package service

import (
	"fmt"
	"math"
	"regexp"
	"strconv"
	"strings"

	"takarmargin/internal/dto"
)

// takaSystemManualPrompt grounds Gemini/Groq in Taka's exact screens, plain-Indonesian
// terminology, formulas, and human-in-the-loop input draft schemas.
const takaSystemManualPrompt = `PETA SISTEM APLIKASI TAKA (untuk menjawab pertanyaan cara pakai & bantu input):
- Alur 3 langkah awal untuk usaha baru: (1) Catat bahan belanja & susut masak di menu "Daftar Bahan" (/ingredients), (2) Susun resep & harga jual di "Resep & Takaran" (/recipes/new), (3) Pantau untung & coba kenaikan harga di "Dasbor Utama" (/dashboard) dan "Simulasi Harga" (/simulator).
- Menu Pemilik (OWNER): Dasbor Utama (/dashboard), Simulasi Harga (/simulator), Resep & Takaran (/recipes), Daftar Bahan (/ingredients), Riwayat Harga (/ledger), Tim Dapur (modal tambah/hapus akun Staf Dapur), Panduan & Istilah (/guide).
- Mode Dapur Aman (STAFF): Staf dapur hanya melihat Buku Resep Dapur (takaran bersih/berat saji, berat mentah ambil gudang, hitung ulang porsi 1x-500x, checklist timbangan, SOP) tanpa akses harga beli, modal/HPP, atau untung.
- Istilah sederhana: Modal/HPP = biaya bahan setelah susut masak + kemasan + gas/listrik; Susut Masak (AP->EP) = berat mentah menyusut jadi berat siap saji; Target Balik Modal (BEP) = minimal porsi terjual/bulan untuk menutup biaya tetap; Margin Sehat >= 30%; Opsi A = rekomendasi harga jual kelipatan Rp500; Opsi B = efisiensi porsi maks 20%.
- BANTU INPUT (OPSIONAL, HANYA jika pemilik secara eksplisit meminta menambah/mengubah data): sertakan field "proposed_action" dalam JSON dengan salah satu type:
  1. "create_ingredient": {"type":"create_ingredient","title":"Tambah Bahan Baku Baru","summary":"...","payload":{"name":"...","purchase_unit":"kg|L|pcs","purchase_qty":1,"current_price_idr":95000,"yield_pct":65,"note":"Ditambahkan lewat Taka Copilot"}}
  2. "update_ingredient_price": {"type":"update_ingredient_price","title":"Perbarui Harga Bahan","summary":"...","payload":{"ingredient_id":3,"new_price_idr":75000,"note":"Diperbarui lewat Taka Copilot"}}
  3. "update_fixed_cost": {"type":"update_fixed_cost","title":"Perbarui Biaya Tetap Bulanan","summary":"...","payload":{"monthly_fixed_cost_idr":3500000}}
  4. "open_recipe_draft": {"type":"open_recipe_draft","title":"Siapkan Draft Resep Baru","summary":"...","payload":{"name":"...","category":"Makanan|Minuman|Promo|Snack","selling_price_idr":15000,"packaging_cost_idr":1000,"overhead_cost_idr":500,"target_margin_pct":30}}
Jangan pernah mengisi "proposed_action" untuk pertanyaan analisis biasa atau simulasi.`

var (
	reCurrencyPhrase = regexp.MustCompile(`(?i)(?:rp\.?\s*)?(\d+(?:[.,]\d+)*)\s*(juta|jt|ribu|rb|k)?\b`)
	reQtyUnit        = regexp.MustCompile(`(?i)\b(\d+(?:[.,]\d+)?)\s*(kg|kilogram|kilo|l|liter|ltr|pcs|butir|buah|biji|pack|bungkus)\b`)
	reYieldExplicit  = regexp.MustCompile(`(?i)(?:yield|rendemen|susut\s*(?:jadi|sisa)?)\s*[:=]?\s*(\d{1,3})\s*%?`)
	reTargetMargin   = regexp.MustCompile(`(?i)target(?:\s*(?:margin|untung))?\s*[:=]?\s*(\d{1,2})\s*%?`)
	rePackagingPrice = regexp.MustCompile(`(?i)(?:kemasan|packing|cup|box)\s*(?:rp\.?\s*)?(\d+(?:[.,]\d+)*\s*(?:juta|jt|ribu|rb|k)?)`)
	reOverheadPrice  = regexp.MustCompile(`(?i)(?:overhead|gas|listrik)\s*(?:rp\.?\s*)?(\d+(?:[.,]\d+)*\s*(?:juta|jt|ribu|rb|k)?)`)
	reSellingPrice   = regexp.MustCompile(`(?i)(?:harga\s*jual|jual|harga)\s*(?:rp\.?\s*)?(\d+(?:[.,]\d+)*\s*(?:juta|jt|ribu|rb|k)?)`)
)

// ParseIDRNumber parses common Indonesian currency formats into whole Rupiah integers,
// e.g. "75000" -> 75000, "48.000" -> 48000, "3,5 juta" -> 3500000, "25rb" -> 25000.
func ParseIDRNumber(raw string) int64 {
	m := reCurrencyPhrase.FindStringSubmatch(strings.TrimSpace(raw))
	if len(m) < 2 {
		return 0
	}
	numToken := m[1]
	suffix := strings.ToLower(m[2])

	if suffix != "" {
		// With unit suffix (juta/ribu/k), comma or dot acts as decimal separator unless 3 trailing digits.
		normalized := strings.ReplaceAll(numToken, ",", ".")
		val, err := strconv.ParseFloat(normalized, 64)
		if err != nil || val <= 0 {
			return 0
		}
		switch suffix {
		case "juta", "jt":
			return int64(math.Round(val * 1_000_000))
		case "ribu", "rb", "k":
			return int64(math.Round(val * 1_000))
		}
	}

	// Plain numeric token: strip Indonesian thousand dots ("48.000" -> "48000").
	clean := strings.ReplaceAll(numToken, ".", "")
	clean = strings.ReplaceAll(clean, ",", "")
	val, err := strconv.ParseInt(clean, 10, 64)
	if err != nil || val <= 0 {
		return 0
	}
	return val
}

// ParseInputActionIntent deterministically parses OWNER natural-language data entry commands
// into validated human-in-the-loop action drafts (zero silent DB writes).
func ParseInputActionIntent(query string, ingredients []dto.IngredientDTO) *dto.CopilotProposedAction {
	lower := strings.ToLower(strings.TrimSpace(query))

	// Never treat price-shock simulations ("simulasi", "kalau ... naik 25%") as real DB writes.
	if strings.Contains(lower, "simulasi") || strings.Contains(lower, "kalau ") || strings.Contains(lower, "misal") {
		return nil
	}

	// 1. Update monthly fixed cost ("atur biaya tetap bulanan jadi 3,5 juta")
	if (strings.Contains(lower, "biaya tetap") || strings.Contains(lower, "fixed cost") || strings.Contains(lower, "biaya sewa")) &&
		hasAnySubstring(lower, "atur", "ubah", "ganti", "set ", "jadi", "update", "simpan", "isi") {
		amount := extractBestCurrency(lower, 1000)
		if amount > 0 && amount <= 1_000_000_000_000 {
			return &dto.CopilotProposedAction{
				Type:    "update_fixed_cost",
				Title:   "Perbarui Biaya Tetap Bulanan",
				Summary: fmt.Sprintf("Ubah biaya tetap bulanan usaha menjadi %s/bulan untuk menghitung ulang Target Balik Modal (BEP).", formatIDRInt(amount)),
				Payload: map[string]any{
					"monthly_fixed_cost_idr": amount,
				},
			}
		}
	}

	// 2. Update existing ingredient price ("update harga Cabai Rawit Merah jadi 75000")
	if hasAnySubstring(lower, "update harga", "ubah harga", "ganti harga", "naikkan harga", "turunkan harga", "set harga", "perbarui harga") {
		if matched := matchIngredientInText(lower, ingredients); matched != nil {
			price := extractPriceAfterAnchor(lower, "jadi", "ke", "menjadi", "rp")
			if price == 0 {
				price = extractBestCurrency(lower, 100)
			}
			if price > 0 {
				return &dto.CopilotProposedAction{
					Type:    "update_ingredient_price",
					Title:   "Perbarui Harga " + matched.Name,
					Summary: fmt.Sprintf("Ubah harga %s dari %s menjadi %s/%s (otomatis tercatat di Riwayat Harga).", matched.Name, formatIDRInt(matched.CurrentPriceIDR), formatIDRInt(price), matched.PurchaseUnit),
					Payload: map[string]any{
						"ingredient_id":     matched.ID,
						"ingredient_name":   matched.Name,
						"purchase_unit":     matched.PurchaseUnit,
						"old_price_idr":     matched.CurrentPriceIDR,
						"new_price_idr":     price,
						"current_price_idr": price,
						"note":              "Diperbarui lewat Taka Copilot",
					},
				}
			}
		}
	}

	// 3. Create new ingredient ("tambah bahan Udang Segar 1 kg harga 95000")
	if hasAnySubstring(lower, "tambah bahan", "tambahkan bahan", "input bahan", "catat bahan", "masukkan bahan", "buat bahan", "tambahin bahan") {
		name := extractIngredientNameForCreate(query)
		price := extractPriceAfterAnchor(lower, "harga", "rp", "seharga", "senilai")
		if price == 0 {
			price = extractBestCurrency(lower, 100)
		}
		if name != "" && price > 0 {
			qty, unit := extractQtyAndUnit(lower)
			est := estimateYieldLocal(name, unit)
			yieldPct := est.SuggestedYieldPct
			yieldNote := fmt.Sprintf("Auto-estimasi Taka (%s)", est.RangeLabel)
			if ym := reYieldExplicit.FindStringSubmatch(lower); len(ym) >= 2 {
				if parsed, err := strconv.ParseFloat(ym[1], 64); err == nil && parsed >= 10 && parsed <= 100 {
					yieldPct = parsed
					yieldNote = "Sesuai angka yang Anda masukkan"
				}
			}
			return &dto.CopilotProposedAction{
				Type:    "create_ingredient",
				Title:   "Simpan Bahan Baku Baru",
				Summary: fmt.Sprintf("Tambahkan %s (%g %s) seharga %s dengan perkiraan susut/rendemen %.0f%%.", name, qty, unit, formatIDRInt(price), yieldPct),
				Payload: map[string]any{
					"name":              name,
					"purchase_unit":     unit,
					"purchase_qty":      qty,
					"current_price_idr": price,
					"yield_pct":         yieldPct,
					"yield_hint":        yieldNote,
					"note":              "Ditambahkan lewat Taka Copilot",
				},
			}
		}
	}

	// 4. Open pre-filled new recipe draft ("buat resep Es Teh Manis harga jual 6000 kemasan 500")
	if hasAnySubstring(lower, "buat resep", "bikin resep", "tambah resep", "buat menu", "bikin menu", "tambah menu") {
		name := extractRecipeNameForCreate(query)
		if name != "" {
			selling := int64(20000)
			if sm := reSellingPrice.FindStringSubmatch(lower); len(sm) >= 2 {
				if v := ParseIDRNumber(sm[1]); v >= 500 {
					selling = v
				}
			} else if v := extractBestCurrency(lower, 500); v >= 500 {
				selling = v
			}

			packaging := int64(1200)
			if pm := rePackagingPrice.FindStringSubmatch(lower); len(pm) >= 2 {
				if v := ParseIDRNumber(pm[1]); v >= 0 {
					packaging = v
				}
			}
			overhead := int64(1000)
			if om := reOverheadPrice.FindStringSubmatch(lower); len(om) >= 2 {
				if v := ParseIDRNumber(om[1]); v >= 0 {
					overhead = v
				}
			}
			targetPct := 30.0
			if tm := reTargetMargin.FindStringSubmatch(lower); len(tm) >= 2 {
				if v, err := strconv.ParseFloat(tm[1], 64); err == nil && v >= 5 && v <= 90 {
					targetPct = v
				}
			}
			category := inferRecipeCategory(name)
			return &dto.CopilotProposedAction{
				Type:    "open_recipe_draft",
				Title:   "Siapkan Form Resep Baru",
				Summary: fmt.Sprintf("Buka halaman Buat Resep Baru yang sudah terisi otomatis untuk \"%s\" (kategori %s, jual %s, target untung %.0f%%) agar Anda tinggal pilih takaran bahannya.", name, category, formatIDRInt(selling), targetPct),
				Payload: map[string]any{
					"name":               name,
					"category":           category,
					"selling_price_idr":  selling,
					"packaging_cost_idr": packaging,
					"overhead_cost_idr":  overhead,
					"target_margin_pct":  targetPct,
				},
			}
		}
	}

	return nil
}

// SanitizeProposedAction validates an LLM-proposed action against strict bounds and real
// workspace IDs so external models can never hallucinate invalid units or cross-tenant IDs.
func SanitizeProposedAction(raw *dto.CopilotProposedAction, ingredients []dto.IngredientDTO) *dto.CopilotProposedAction {
	if raw == nil || raw.Payload == nil {
		return nil
	}
	switch raw.Type {
	case "create_ingredient":
		name := strings.TrimSpace(asString(raw.Payload["name"]))
		price := asInt64(raw.Payload["current_price_idr"])
		if len([]rune(name)) < 2 || len([]rune(name)) > 120 || price <= 0 {
			return nil
		}
		unit := normalizeUnit(asString(raw.Payload["purchase_unit"]))
		qty := asFloat64(raw.Payload["purchase_qty"])
		if qty <= 0 || qty > 10000 {
			qty = 1
		}
		yieldPct := asFloat64(raw.Payload["yield_pct"])
		if yieldPct < 10 || yieldPct > 100 {
			yieldPct = estimateYieldLocal(name, unit).SuggestedYieldPct
		}
		return &dto.CopilotProposedAction{
			Type:    "create_ingredient",
			Title:   fallbackStr(raw.Title, "Simpan Bahan Baku Baru"),
			Summary: fallbackStr(raw.Summary, fmt.Sprintf("Tambahkan %s (%g %s) seharga %s dengan rendemen %.0f%%.", name, qty, unit, formatIDRInt(price), yieldPct)),
			Payload: map[string]any{
				"name":              name,
				"purchase_unit":     unit,
				"purchase_qty":      qty,
				"current_price_idr": price,
				"yield_pct":         math.Round(yieldPct*10) / 10,
				"note":              fallbackStr(asString(raw.Payload["note"]), "Ditambahkan lewat Taka Copilot"),
			},
		}

	case "update_ingredient_price":
		ingID := asInt64(raw.Payload["ingredient_id"])
		newPrice := asInt64(raw.Payload["new_price_idr"])
		if newPrice == 0 {
			newPrice = asInt64(raw.Payload["current_price_idr"])
		}
		if ingID <= 0 || newPrice <= 0 {
			return nil
		}
		var target *dto.IngredientDTO
		for i := range ingredients {
			if ingredients[i].ID == ingID {
				target = &ingredients[i]
				break
			}
		}
		if target == nil {
			return nil // Anti-IDOR & anti-hallucination: ingredient must exist in this workspace.
		}
		return &dto.CopilotProposedAction{
			Type:    "update_ingredient_price",
			Title:   fallbackStr(raw.Title, "Perbarui Harga "+target.Name),
			Summary: fallbackStr(raw.Summary, fmt.Sprintf("Ubah harga %s dari %s menjadi %s/%s (tercatat di Riwayat Harga).", target.Name, formatIDRInt(target.CurrentPriceIDR), formatIDRInt(newPrice), target.PurchaseUnit)),
			Payload: map[string]any{
				"ingredient_id":     target.ID,
				"ingredient_name":   target.Name,
				"purchase_unit":     target.PurchaseUnit,
				"old_price_idr":     target.CurrentPriceIDR,
				"new_price_idr":     newPrice,
				"current_price_idr": newPrice,
				"note":              fallbackStr(asString(raw.Payload["note"]), "Diperbarui lewat Taka Copilot"),
			},
		}

	case "update_fixed_cost":
		cost := asInt64(raw.Payload["monthly_fixed_cost_idr"])
		if cost < 0 || cost > 1_000_000_000_000 {
			return nil
		}
		return &dto.CopilotProposedAction{
			Type:    "update_fixed_cost",
			Title:   fallbackStr(raw.Title, "Perbarui Biaya Tetap Bulanan"),
			Summary: fallbackStr(raw.Summary, fmt.Sprintf("Ubah biaya tetap bulanan menjadi %s/bulan.", formatIDRInt(cost))),
			Payload: map[string]any{
				"monthly_fixed_cost_idr": cost,
			},
		}

	case "open_recipe_draft":
		name := strings.TrimSpace(asString(raw.Payload["name"]))
		if len([]rune(name)) < 2 || len([]rune(name)) > 120 {
			return nil
		}
		selling := asInt64(raw.Payload["selling_price_idr"])
		if selling <= 0 {
			selling = 20000
		}
		packaging := asInt64(raw.Payload["packaging_cost_idr"])
		if packaging < 0 {
			packaging = 1200
		}
		overhead := asInt64(raw.Payload["overhead_cost_idr"])
		if overhead < 0 {
			overhead = 1000
		}
		targetPct := asFloat64(raw.Payload["target_margin_pct"])
		if targetPct < 5 || targetPct > 90 {
			targetPct = 30
		}
		cat := fallbackStr(asString(raw.Payload["category"]), inferRecipeCategory(name))
		return &dto.CopilotProposedAction{
			Type:    "open_recipe_draft",
			Title:   fallbackStr(raw.Title, "Siapkan Draft Resep Baru"),
			Summary: fallbackStr(raw.Summary, fmt.Sprintf("Buka form Resep Baru terisi otomatis untuk \"%s\" (harga jual %s).", name, formatIDRInt(selling))),
			Payload: map[string]any{
				"name":               name,
				"category":           cat,
				"selling_price_idr":  selling,
				"packaging_cost_idr": packaging,
				"overhead_cost_idr":  overhead,
				"target_margin_pct":  targetPct,
			},
		}
	default:
		return nil
	}
}

func buildProposedActionResponse(action *dto.CopilotProposedAction) *dto.CopilotResponse {
	metrics := make([]dto.CopilotMetricChip, 0, 3)
	bullets := make([]string, 0, 3)

	switch action.Type {
	case "create_ingredient":
		name := asString(action.Payload["name"])
		qty := asFloat64(action.Payload["purchase_qty"])
		unit := asString(action.Payload["purchase_unit"])
		price := asInt64(action.Payload["current_price_idr"])
		yieldPct := asFloat64(action.Payload["yield_pct"])
		metrics = append(metrics,
			dto.CopilotMetricChip{Label: "Bahan Baru", Value: name, Tone: "positive"},
			dto.CopilotMetricChip{Label: "Harga Beli", Value: fmt.Sprintf("%s / %g %s", formatIDRInt(price), qty, unit), Tone: "neutral"},
			dto.CopilotMetricChip{Label: "Susut / Yield", Value: fmt.Sprintf("%.0f%%", yieldPct), Tone: "positive"},
		)
		bullets = append(bullets,
			"Periksa detail bahan di kartu konfirmasi bawah, lalu klik \"Simpan Sekarang\" agar langsung masuk ke Daftar Bahan & Riwayat Harga.",
			"Jika perkiraan susut masak (yield%) berbeda dari dapur Anda, Anda bisa langsung ubah kapan saja di menu Daftar Bahan.",
		)
	case "update_ingredient_price":
		oldP := asInt64(action.Payload["old_price_idr"])
		newP := asInt64(action.Payload["new_price_idr"])
		delta := newP - oldP
		tone := "positive"
		if delta > 0 {
			tone = "warning"
		}
		metrics = append(metrics,
			dto.CopilotMetricChip{Label: "Harga Lama", Value: formatIDRInt(oldP), Tone: "neutral"},
			dto.CopilotMetricChip{Label: "Harga Baru", Value: formatIDRInt(newP), Tone: tone},
			dto.CopilotMetricChip{Label: "Selisih", Value: fmt.Sprintf("%+d Rp", delta), Tone: tone},
		)
		bullets = append(bullets,
			"Pembaruan ini memakai transaksi aman database sehingga harga lama dan baru otomatis tercatat di menu Riwayat Harga.",
			"Setelah disimpan, seluruh modal (HPP) dan keuntungan resep yang memakai bahan ini langsung terhitung ulang.",
		)
	case "update_fixed_cost":
		cost := asInt64(action.Payload["monthly_fixed_cost_idr"])
		metrics = append(metrics,
			dto.CopilotMetricChip{Label: "Biaya Tetap Baru", Value: formatIDRInt(cost) + "/bln", Tone: "positive"},
		)
		bullets = append(bullets,
			"Biaya tetap (sewa, listrik, gaji tetap) dipakai untuk menghitung Target Balik Modal (BEP) bulanan di Dasbor Utama.",
			"Klik \"Simpan Sekarang\" di bawah untuk menerapkan angka baru ini.",
		)
	case "open_recipe_draft":
		name := asString(action.Payload["name"])
		price := asInt64(action.Payload["selling_price_idr"])
		target := asFloat64(action.Payload["target_margin_pct"])
		metrics = append(metrics,
			dto.CopilotMetricChip{Label: "Draft Menu", Value: name, Tone: "positive"},
			dto.CopilotMetricChip{Label: "Harga Jual", Value: formatIDRInt(price), Tone: "neutral"},
			dto.CopilotMetricChip{Label: "Target Untung", Value: fmt.Sprintf("%.0f%%", target), Tone: "positive"},
		)
		bullets = append(bullets,
			"Klik tombol konfirmasi di bawah untuk membuka halaman Buat Resep Baru yang sudah terisi identitas menunya.",
			"Anda tinggal memilih bahan baku dan gramasinya per porsi lalu simpan.",
		)
	}

	return &dto.CopilotResponse{
		Answer:         "Siap! Saya sudah menyiapkan draf datanya. Cek dulu ringkasan di bawah, lalu klik konfirmasi untuk menyimpan langsung ke database.",
		Bullets:        bullets,
		Mood:           "happy",
		Source:         "local_analytics",
		Metrics:        metrics,
		ProposedAction: action,
		FollowUps: []string{
			"Cara mulai dari nol & tambah staf dapur?",
			"Simulasi ayam naik 25% dan cabai +80%",
		},
	}
}

// buildSystemGuideFallback answers system, navigation, and onboarding questions in warm
// plain Indonesian even when offline or without external API keys.
func buildSystemGuideFallback(query string, isStaff bool) *dto.CopilotResponse {
	lower := strings.ToLower(strings.TrimSpace(query))

	// Staff-specific app help
	if isStaff {
		if hasAnySubstring(lower, "cara pakai", "mulai", "panduan", "bisa apa", "fitur", "bantu apa") {
			return &dto.CopilotResponse{
				Answer: "Di Mode Dapur Aman, Taka membantu Anda menakar bahan sesuai porsi pesanan dan mengecek SOP masak tanpa menampilkan data modal/keuntungan usaha.",
				Bullets: []string{
					"Buka Buku Resep Dapur untuk memilih menu lalu atur jumlah porsi (1x sampai 500x porsi katering).",
					"Ikuti kolom 'Berat Saji' (hijau) untuk hasil di piring dan 'Ambil Mentah' (kuning) untuk bahan yang diambil dari gudang.",
					"Anda juga bisa langsung ketik di sini, misal: 'Takaran 15 porsi Nasi Ayam Geprek'.",
				},
				Mood:   "happy",
				Source: "local_analytics",
				Actions: []dto.CopilotAction{
					{Type: "navigate", Label: "Buka Buku Resep Dapur", Path: "/recipes"},
					{Type: "navigate", Label: "Lihat Panduan Dapur", Path: "/guide"},
				},
				FollowUps: []string{
					"Takaran 10 porsi Nasi Ayam Geprek",
					"Beda berat saji dan berat mentah?",
				},
			}
		}
		return nil
	}

	// 1. Staff / Tim Dapur / RBAC help
	if hasAnySubstring(lower, "staf", "staff", "tim dapur", "akun dapur", "karyawan", "rbac", "mode dapur") {
		return &dto.CopilotResponse{
			Answer: "Anda bisa membuat akun khusus Tim Dapur agar staf hanya melihat takaran resep, hitung ulang porsi, dan SOP masak — tanpa pernah bisa melihat harga beli, modal (HPP), atau untung usaha.",
			Bullets: []string{
				"Klik tombol 'Buka Kelola Tim Dapur' di bawah (atau lewat menu Tim Dapur di sidebar kiri) untuk menambah atau menghapus akun staf.",
				"Proteksi ditegakkan di backend Go (blokir 403) dan juga di Taka Copilot agar rahasia modal aman 100%.",
				"Staf bisa langsung login di halaman Masuk menggunakan email dan kata sandi yang Anda buatkan.",
			},
			Mood:   "happy",
			Source: "local_analytics",
			Actions: []dto.CopilotAction{
				{Type: "open_staff_modal", Label: "Buka Kelola Tim Dapur", Path: ""},
				{Type: "navigate", Label: "Lihat Buku Resep", Path: "/recipes"},
			},
			FollowUps: []string{
				"Cara mulai dari nol di Taka?",
				"Tambah bahan Udang Segar 1 kg harga 95000",
			},
		}
	}

	// 2. Onboarding / How to use app / What Copilot can do
	if hasAnySubstring(lower, "cara pakai", "cara kerja", "mulai dari nol", "mulai dari awal", "langkah awal", "panduan", "tutorial", "bisa bantu apa", "bisa apa", "fitur apa") {
		return &dto.CopilotResponse{
			Answer: "Di Taka, Anda cukup ikuti 3 langkah sederhana: (1) Catat bahan belanja & susutnya, (2) Susun resep & harga jual, (3) Pantau untung bersih dan uji simulasi kenaikan harga.",
			Bullets: []string{
				"Bisa bantu input langsung dari chat ini! Contoh ketik: 'Tambah bahan Udang Segar 1 kg harga 95000' atau 'Update harga Cabai Rawit Merah jadi 75000'.",
				"Bisa ubah biaya tetap bulanan ('Atur biaya tetap jadi 3,5 juta') atau siapkan draft resep baru ('Buat resep Es Teh Manis jual 6000').",
				"Setiap aksi input selalu muncul kartu konfirmasi 1-klik dulu sebelum disimpan ke database.",
			},
			Mood:   "happy",
			Source: "local_analytics",
			Actions: []dto.CopilotAction{
				{Type: "navigate", Label: "1. Daftar Bahan", Path: "/ingredients"},
				{Type: "navigate", Label: "2. Buat Resep Baru", Path: "/recipes/new"},
				{Type: "open_staff_modal", Label: "3. Kelola Tim Dapur", Path: ""},
			},
			FollowUps: []string{
				"Tambah bahan Udang Segar 1 kg harga 95000",
				"Atur biaya tetap bulanan jadi 3,5 juta",
				"Apa arti BEP dan Margin?",
			},
		}
	}

	// 3. Glossary / Terms explanation (BEP, HPP, Margin, Opsi A/B)
	if hasAnySubstring(lower, "apa itu", "apa arti", "maksudnya", "bedanya", "jelaskan") &&
		hasAnySubstring(lower, "bep", "balik modal", "hpp", "margin", "opsi a", "opsi b", "susut", "ap", "ep") {
		return &dto.CopilotResponse{
			Answer: "Singkatnya: Modal (HPP) adalah biaya bahan setelah susut masak + kemasan + gas/listrik; Untung (Margin) adalah sisa dari harga jual (target sehat ≥ 30%); dan Target Balik Modal (BEP) adalah jumlah porsi minimal per bulan agar biaya sewa/listrik/gaji tertutup.",
			Bullets: []string{
				"Susut Masak (AP → EP): kalau 1 kg ayam Rp 48.000 susut jadi 800 g matang (yield 80%), biaya aslinya naik jadi Rp 60/g.",
				"Opsi A (Pembulatan Rp500): saran harga jual baru yang dibulatkan rapi ke kelipatan Rp500 agar untung kembali sehat.",
				"Opsi B (Efisiensi Porsi): saran pengurangan gramasi bahan dominan maksimal 20% kalau tidak ingin menaikkan harga jual.",
			},
			Mood:   "happy",
			Source: "local_analytics",
			Actions: []dto.CopilotAction{
				{Type: "navigate", Label: "Buka Panduan & Istilah", Path: "/guide"},
				{Type: "navigate", Label: "Coba Simulasi Harga", Path: "/simulator"},
			},
			FollowUps: []string{
				"Simulasi ayam naik 25% dan cabai +80%",
				"Cara tambah staf dapur?",
			},
		}
	}

	return nil
}

func hasAnySubstring(s string, needles ...string) bool {
	for _, n := range needles {
		if strings.Contains(s, n) {
			return true
		}
	}
	return false
}

func extractBestCurrency(lower string, minVal int64) int64 {
	all := reCurrencyPhrase.FindAllStringSubmatch(lower, -1)
	var best int64
	for _, m := range all {
		v := ParseIDRNumber(m[0])
		if v >= minVal && v > best {
			best = v
		}
	}
	return best
}

func extractPriceAfterAnchor(lower string, anchors ...string) int64 {
	for _, anc := range anchors {
		idx := strings.Index(lower, anc)
		if idx < 0 {
			continue
		}
		tail := lower[idx+len(anc):]
		if v := ParseIDRNumber(tail); v >= 100 {
			return v
		}
	}
	return 0
}

func extractQtyAndUnit(lower string) (float64, string) {
	if m := reQtyUnit.FindStringSubmatch(lower); len(m) >= 3 {
		qty, err := strconv.ParseFloat(strings.ReplaceAll(m[1], ",", "."), 64)
		if err != nil || qty <= 0 {
			qty = 1
		}
		return qty, normalizeUnit(m[2])
	}
	return 1, "kg"
}

func normalizeUnit(raw string) string {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case "l", "liter", "ltr":
		return "L"
	case "pcs", "butir", "buah", "biji", "pack", "bungkus":
		return "pcs"
	default:
		return "kg"
	}
}

func extractIngredientNameForCreate(query string) string {
	rePrefix := regexp.MustCompile(`(?i)^.*?(?:tambah(?:kan|in)?|input|catat|masukkan|buat)\s+bahan(?:\s+baku)?\s+`)
	rest := strings.TrimSpace(rePrefix.ReplaceAllString(query, ""))
	if rest == "" {
		return ""
	}
	// Cut before quantity/price/yield markers.
	reCut := regexp.MustCompile(`(?i)\s+(?:\d+(?:[.,]\d+)?\s*(?:kg|kilogram|kilo|l|liter|ltr|pcs|butir|buah|biji|pack|bungkus)\b|harga\b|rp\.?\s*\d|seharga\b|senilai\b|yield\b|rendemen\b|susut\b|\d{4,}).*$`)
	clean := strings.TrimSpace(reCut.ReplaceAllString(rest, ""))
	clean = strings.Trim(clean, `"'.,:- `)
	if len([]rune(clean)) < 2 {
		return ""
	}
	if len([]rune(clean)) > 120 {
		clean = string([]rune(clean)[:120])
	}
	return titleCaseWords(clean)
}

func extractRecipeNameForCreate(query string) string {
	rePrefix := regexp.MustCompile(`(?i)^.*?(?:buat|bikin|tambah(?:kan|in)?)\s+(?:resep|menu)(?:\s+baru)?\s+`)
	rest := strings.TrimSpace(rePrefix.ReplaceAllString(query, ""))
	if rest == "" {
		return ""
	}
	reCut := regexp.MustCompile(`(?i)\s+(?:harga\s*jual\b|jual\b|harga\b|kemasan\b|packing\b|overhead\b|target\b|rp\.?\s*\d|\d{4,}).*$`)
	clean := strings.TrimSpace(reCut.ReplaceAllString(rest, ""))
	clean = strings.Trim(clean, `"'.,:- `)
	if len([]rune(clean)) < 2 {
		return ""
	}
	if len([]rune(clean)) > 120 {
		clean = string([]rune(clean)[:120])
	}
	return titleCaseWords(clean)
}

func inferRecipeCategory(name string) string {
	lower := strings.ToLower(name)
	if hasAnySubstring(lower, "es ", "kopi", "teh", "jus", "juice", "latte", "matcha", "coklat", "susu", "minum", "thai tea", "boba") {
		return "Minuman"
	}
	if hasAnySubstring(lower, "paket", "promo", "hemat", "bundling") {
		return "Promo"
	}
	if hasAnySubstring(lower, "roti", "kue", "pisang", "gorengan", "kentang", "dimsum", "cemilan", "snack", "brownies") {
		return "Snack"
	}
	return "Makanan"
}

func titleCaseWords(s string) string {
	words := strings.Fields(s)
	for i, w := range words {
		runes := []rune(w)
		if len(runes) > 0 {
			first := strings.ToUpper(string(runes[0]))
			words[i] = first + string(runes[1:])
		}
	}
	return strings.Join(words, " ")
}

func asString(v any) string {
	if s, ok := v.(string); ok {
		return s
	}
	return ""
}

func asFloat64(v any) float64 {
	switch n := v.(type) {
	case float64:
		return n
	case float32:
		return float64(n)
	case int:
		return float64(n)
	case int64:
		return float64(n)
	case string:
		f, _ := strconv.ParseFloat(strings.TrimSpace(n), 64)
		return f
	default:
		return 0
	}
}

func asInt64(v any) int64 {
	switch n := v.(type) {
	case int64:
		return n
	case int:
		return int64(n)
	case float64:
		return int64(math.Round(n))
	case string:
		return ParseIDRNumber(n)
	default:
		return 0
	}
}

func fallbackStr(val, def string) string {
	if strings.TrimSpace(val) != "" {
		return strings.TrimSpace(val)
	}
	return def
}
