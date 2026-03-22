package database

import (
	"log"

	"github.com/panel/core/config"
	"github.com/panel/core/models"
	"gorm.io/driver/sqlite"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

var DB *gorm.DB

func Init() {
	var err error
	DB, err = gorm.Open(sqlite.Open(config.C.DBPath), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Warn),
	})
	if err != nil {
		log.Fatalf("Failed to connect to database: %v", err)
	}

	sqlDB, err := DB.DB()
	if err != nil {
		log.Fatalf("Failed to get sql.DB: %v", err)
	}
	sqlDB.SetMaxOpenConns(1) // SQLite is single-writer

	if err := DB.AutoMigrate(
		&models.User{},
		&models.AuditLog{},
		&models.LoginLog{},
		&models.MailDomain{},
		&models.MailAccount{},
		&models.MailForwarder{},
		&models.MCServer{},
	); err != nil {
		log.Fatalf("Failed to migrate database: %v", err)
	}

	SeedAdmin()
}
