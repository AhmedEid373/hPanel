package services

import (
	"errors"
	"time"

	"github.com/panel/core/database"
	"github.com/panel/core/dto"
	"github.com/panel/core/models"
	"github.com/panel/core/utils"
)

func Login(email, password string) (*dto.TokenResponse, string, error) {
	var user models.User
	if err := database.DB.Where("email = ? AND is_active = ?", email, true).First(&user).Error; err != nil {
		return nil, "", errors.New("invalid credentials")
	}

	if !utils.CheckPassword(password, user.PasswordHash) {
		return nil, "", errors.New("invalid credentials")
	}

	accessToken, err := utils.GenerateAccessToken(user.ID, user.Email, string(user.Role))
	if err != nil {
		return nil, "", err
	}

	refreshToken, err := utils.GenerateRefreshToken(user.ID, user.Email, string(user.Role))
	if err != nil {
		return nil, "", err
	}

	now := time.Now()
	database.DB.Model(&user).Update("last_login_at", now)

	return &dto.TokenResponse{
		AccessToken: accessToken,
		User: dto.UserInfo{
			ID:       user.ID,
			Email:    user.Email,
			Username: user.Username,
			Role:     string(user.Role),
		},
	}, refreshToken, nil
}

func RefreshTokens(refreshToken string) (string, string, *dto.UserInfo, error) {
	claims, err := utils.ValidateRefreshToken(refreshToken)
	if err != nil {
		return "", "", nil, errors.New("invalid refresh token")
	}

	var user models.User
	if err := database.DB.Where("id = ? AND is_active = ?", claims.UserID, true).First(&user).Error; err != nil {
		return "", "", nil, errors.New("user not found")
	}

	newAccess, err := utils.GenerateAccessToken(user.ID, user.Email, string(user.Role))
	if err != nil {
		return "", "", nil, err
	}

	newRefresh, err := utils.GenerateRefreshToken(user.ID, user.Email, string(user.Role))
	if err != nil {
		return "", "", nil, err
	}

	userInfo := &dto.UserInfo{
		ID:       user.ID,
		Email:    user.Email,
		Username: user.Username,
		Role:     string(user.Role),
	}

	return newAccess, newRefresh, userInfo, nil
}
