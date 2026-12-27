package service

import (
	"errors"
	"strings"

	"golang.org/x/crypto/bcrypt"
)

const (
	DefaultBcryptCost = 10
	MinBcryptCost     = 10
	MaxBcryptCost     = 14
	MaxPasswordBytes  = 72
)

var (
	ErrPasswordTooLong = errors.New("password maksimal 72 byte")
	ErrInvalidCost     = errors.New("bcrypt cost harus berada di rentang 10 sampai 14")
)

// PasswordHasher wraps bcrypt with strict 72-byte boundary validation and a
// startup-generated dummy hash to equalize CPU timing against email enumeration.
type PasswordHasher struct {
	cost      int
	dummyHash []byte
}

// NewPasswordHasher creates a PasswordHasher calibrated to cost in [10, 14].
func NewPasswordHasher(cost int) (*PasswordHasher, error) {
	if cost == 0 {
		cost = DefaultBcryptCost
	}
	if cost < MinBcryptCost || cost > MaxBcryptCost {
		return nil, ErrInvalidCost
	}
	dummy, err := bcrypt.GenerateFromPassword([]byte("takarmargin-dummy-timing-guard-v1"), cost)
	if err != nil {
		return nil, err
	}
	return &PasswordHasher{cost: cost, dummyHash: dummy}, nil
}

// Hash generates a salted bcrypt digest while rejecting inputs exceeding bcrypt's 72-byte cap.
func (h *PasswordHasher) Hash(plain string) (string, error) {
	if len([]byte(plain)) > MaxPasswordBytes {
		return "", ErrPasswordTooLong
	}
	out, err := bcrypt.GenerateFromPassword([]byte(plain), h.cost)
	if err != nil {
		return "", err
	}
	return string(out), nil
}

// VerifyAndDummy compares plain against hashDB, or runs against dummyHash when
// hashDB is empty so unknown-email login attempts consume comparable CPU time.
func (h *PasswordHasher) VerifyAndDummy(hashDB, plain string) bool {
	if len([]byte(plain)) > MaxPasswordBytes {
		return false
	}
	target := h.dummyHash
	isDummy := hashDB == ""
	if !isDummy {
		target = []byte(hashDB)
	}
	err := bcrypt.CompareHashAndPassword(target, []byte(plain))
	return !isDummy && err == nil
}

// NormalizeEmail canonicalizes email inputs before lookup or storage.
func NormalizeEmail(email string) string {
	return strings.ToLower(strings.TrimSpace(email))
}
