package middleware

import (
	"context"
	"math"
	"net/http"
	"strconv"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
	"golang.org/x/time/rate"
)

type ipEntry struct {
	limiter  *rate.Limiter
	lastSeen time.Time
}

// IPRateLimiter provides bounded, concurrency-safe per-IP token-bucket limiting
// without requiring external Redis infrastructure.
type IPRateLimiter struct {
	mu         sync.Mutex
	clients    map[string]*ipEntry
	refillRate rate.Limit
	burst      int
	ttl        time.Duration
	maxEntries int
}

// NewIPRateLimiter starts a background janitor bound to ctx to evict idle IP
// entries and guarantee memory remains bounded under random-IP floods.
func NewIPRateLimiter(ctx context.Context, r rate.Limit, burst int, ttl time.Duration, maxEntries int) *IPRateLimiter {
	rl := &IPRateLimiter{
		clients:    make(map[string]*ipEntry),
		refillRate: r,
		burst:      burst,
		ttl:        ttl,
		maxEntries: maxEntries,
	}
	go rl.cleanup(ctx, time.Minute)
	return rl
}

func (rl *IPRateLimiter) cleanup(ctx context.Context, interval time.Duration) {
	ticker := time.NewTicker(interval)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			now := time.Now()
			rl.mu.Lock()
			for ip, entry := range rl.clients {
				if now.Sub(entry.lastSeen) > rl.ttl {
					delete(rl.clients, ip)
				}
			}
			rl.mu.Unlock()
		}
	}
}

func (rl *IPRateLimiter) getLimiter(ip string) (*rate.Limiter, bool) {
	now := time.Now()
	rl.mu.Lock()
	defer rl.mu.Unlock()

	if entry, ok := rl.clients[ip]; ok {
		entry.lastSeen = now
		return entry.limiter, true
	}

	if len(rl.clients) >= rl.maxEntries {
		for k, v := range rl.clients {
			if now.Sub(v.lastSeen) > rl.ttl {
				delete(rl.clients, k)
			}
		}
		if len(rl.clients) >= rl.maxEntries {
			return nil, false
		}
	}

	lim := rate.NewLimiter(rl.refillRate, rl.burst)
	rl.clients[ip] = &ipEntry{limiter: lim, lastSeen: now}
	return lim, true
}

// Middleware rejects requests exceeding the token bucket with 429 and Retry-After.
// Caller must lock router.SetTrustedProxies(...) so X-Forwarded-For cannot be spoofed.
func (rl *IPRateLimiter) Middleware() gin.HandlerFunc {
	return rl.MiddlewareWithMessage("Terlalu banyak percobaan login, coba lagi dalam beberapa detik.")
}

// MiddlewareWithMessage rejects excess requests with a caller-specific Indonesian error message.
func (rl *IPRateLimiter) MiddlewareWithMessage(message string) gin.HandlerFunc {
	if message == "" {
		message = "Terlalu banyak permintaan, coba lagi dalam beberapa detik."
	}
	return func(c *gin.Context) {
		ip := c.ClientIP()
		lim, ok := rl.getLimiter(ip)
		if !ok {
			c.Header("Retry-After", "60")
			c.AbortWithStatusJSON(http.StatusTooManyRequests, gin.H{
				"error": gin.H{
					"code":    "RATE_LIMITED",
					"message": "Server sedang sibuk, silakan coba kembali sebentar lagi.",
				},
			})
			return
		}

		res := lim.Reserve()
		if !res.OK() {
			c.Header("Retry-After", "15")
			c.AbortWithStatusJSON(http.StatusTooManyRequests, gin.H{
				"error": gin.H{
					"code":    "RATE_LIMITED",
					"message": message,
				},
			})
			return
		}
		if delay := res.Delay(); delay > 0 {
			// Cancel reservation on rejection so future tokens are not consumed unfairly.
			res.Cancel()
			waitSec := int(math.Ceil(delay.Seconds()))
			if waitSec < 1 {
				waitSec = 1
			}
			c.Header("Retry-After", strconv.Itoa(waitSec))
			c.AbortWithStatusJSON(http.StatusTooManyRequests, gin.H{
				"error": gin.H{
					"code":        "RATE_LIMITED",
					"message":     message,
					"retry_after": waitSec,
				},
			})
			return
		}

		c.Next()
	}
}
