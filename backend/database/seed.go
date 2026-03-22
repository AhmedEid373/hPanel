package database

import (
	"log"

	"github.com/panel/core/config"
	"github.com/panel/core/models"
	"github.com/panel/core/utils"
)

func SeedAdmin() {
	var count int64
	DB.Model(&models.User{}).Where("role = ?", models.RoleAdmin).Count(&count)
	if count > 0 {
		return
	}

	hash, err := utils.HashPassword(config.C.AdminPassword)
	if err != nil {
		log.Fatalf("Failed to hash admin password: %v", err)
	}

	admin := models.User{
		Email:        config.C.AdminEmail,
		Username:     "admin",
		PasswordHash: hash,
		Role:         models.RoleAdmin,
		IsActive:     true,
	}

	if err := DB.Create(&admin).Error; err != nil {
		log.Printf("Admin user already exists or error: %v", err)
		return
	}

	log.Printf("Admin user created: %s", config.C.AdminEmail)
}
