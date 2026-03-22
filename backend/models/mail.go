package models

import (
	"time"

	"gorm.io/gorm"
)

type MailDomain struct {
	ID        uint           `gorm:"primarykey" json:"id"`
	CreatedAt time.Time      `json:"created_at"`
	UpdatedAt time.Time      `json:"updated_at"`
	DeletedAt gorm.DeletedAt `gorm:"index" json:"-"`

	Domain   string `gorm:"uniqueIndex;not null" json:"domain"`
	IsActive bool   `gorm:"not null;default:true" json:"is_active"`

	Accounts   []MailAccount   `gorm:"foreignKey:DomainID" json:"accounts,omitempty"`
	Forwarders []MailForwarder `gorm:"foreignKey:DomainID" json:"forwarders,omitempty"`
}

type MailAccount struct {
	ID        uint           `gorm:"primarykey" json:"id"`
	CreatedAt time.Time      `json:"created_at"`
	UpdatedAt time.Time      `json:"updated_at"`
	DeletedAt gorm.DeletedAt `gorm:"index" json:"-"`

	DomainID     uint   `gorm:"not null;index" json:"domain_id"`
	Username     string `gorm:"not null" json:"username"` // info, admin, noreply ...
	PasswordHash string `gorm:"not null" json:"-"`        // bcrypt for panel
	PasswordPlain string `gorm:"not null" json:"-"`       // for dovecot passwd-file
	QuotaMB      int    `gorm:"not null;default:500" json:"quota_mb"`
	IsActive     bool   `gorm:"not null;default:true" json:"is_active"`

	Domain MailDomain `gorm:"foreignKey:DomainID" json:"domain,omitempty"`
}

type MailForwarder struct {
	ID        uint           `gorm:"primarykey" json:"id"`
	CreatedAt time.Time      `json:"created_at"`
	DeletedAt gorm.DeletedAt `gorm:"index" json:"-"`

	DomainID    uint   `gorm:"not null;index" json:"domain_id"`
	Source      string `gorm:"not null" json:"source"`      // info@domain.com
	Destination string `gorm:"not null" json:"destination"` // external@gmail.com

	Domain MailDomain `gorm:"foreignKey:DomainID" json:"domain,omitempty"`
}
