package models

import "time"

type MCServer struct {
	ID         uint      `gorm:"primarykey" json:"id"`
	CreatedAt  time.Time `json:"created_at"`
	UpdatedAt  time.Time `json:"updated_at"`
	Name       string    `gorm:"unique;not null" json:"name"`
	Version    string    `json:"version"`
	Type       string    `json:"type"` // vanilla, paper, fabric, forge
	Port       int       `json:"port"`
	MemoryMB   int       `json:"memory_mb"`
	MOTD       string    `json:"motd"`
	MaxPlayers int       `json:"max_players"`
	Status      string    `json:"status"`       // stopped, starting, running, stopping
	JavaVersion string    `json:"java_version"` // 8, 11, 17, 21
}
