package service

import (
	"strings"
	"testing"
)

func TestPasswordHasher(t *testing.T) {
	h, err := NewPasswordHasher(10)
	if err != nil {
		t.Fatalf("NewPasswordHasher: %v", err)
	}

	hash, err := h.Hash("TakarDemo2027!")
	if err != nil {
		t.Fatalf("Hash: %v", err)
	}
	if !h.VerifyAndDummy(hash, "TakarDemo2027!") {
		t.Error("expected valid password to verify")
	}
	if h.VerifyAndDummy(hash, "WrongPassword") {
		t.Error("expected wrong password to fail")
	}
	if h.VerifyAndDummy("", "TakarDemo2027!") {
		t.Error("expected empty DB hash (dummy path) to return false")
	}

	tooLong := strings.Repeat("a", 73)
	if _, err := h.Hash(tooLong); err != ErrPasswordTooLong {
		t.Errorf("expected ErrPasswordTooLong, got %v", err)
	}
	if h.VerifyAndDummy(hash, tooLong) {
		t.Error("expected >72 byte password verify to return false")
	}
}
