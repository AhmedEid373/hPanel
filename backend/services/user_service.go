package services

import (
	"errors"

	"github.com/panel/core/database"
	"github.com/panel/core/dto"
	"github.com/panel/core/models"
	"github.com/panel/core/utils"
)

func GetAllUsers() ([]dto.UserResponse, error) {
	var users []models.User
	if err := database.DB.Find(&users).Error; err != nil {
		return nil, err
	}

	result := make([]dto.UserResponse, 0, len(users))
	for _, u := range users {
		result = append(result, toUserResponse(u))
	}
	return result, nil
}

func GetUserByID(id uint) (*dto.UserResponse, error) {
	var user models.User
	if err := database.DB.First(&user, id).Error; err != nil {
		return nil, errors.New("user not found")
	}
	r := toUserResponse(user)
	return &r, nil
}

func CreateUser(req dto.CreateUserRequest) (*dto.UserResponse, error) {
	hash, err := utils.HashPassword(req.Password)
	if err != nil {
		return nil, err
	}

	user := models.User{
		Email:        req.Email,
		Username:     req.Username,
		PasswordHash: hash,
		Role:         models.Role(req.Role),
		IsActive:     true,
	}

	if err := database.DB.Create(&user).Error; err != nil {
		return nil, errors.New("email or username already exists")
	}

	r := toUserResponse(user)
	return &r, nil
}

func UpdateUser(id uint, req dto.UpdateUserRequest) (*dto.UserResponse, error) {
	var user models.User
	if err := database.DB.First(&user, id).Error; err != nil {
		return nil, errors.New("user not found")
	}

	updates := map[string]interface{}{}
	if req.Email != "" {
		updates["email"] = req.Email
	}
	if req.Username != "" {
		updates["username"] = req.Username
	}
	if req.Role != "" {
		updates["role"] = req.Role
	}
	if req.IsActive != nil {
		updates["is_active"] = *req.IsActive
	}

	if err := database.DB.Model(&user).Updates(updates).Error; err != nil {
		return nil, err
	}

	r := toUserResponse(user)
	return &r, nil
}

func DeleteUser(id uint, callerID uint) error {
	if id == callerID {
		return errors.New("cannot delete yourself")
	}
	return database.DB.Delete(&models.User{}, id).Error
}

func ChangePassword(userID uint, currentPw, newPw string) error {
	var user models.User
	if err := database.DB.First(&user, userID).Error; err != nil {
		return errors.New("user not found")
	}

	if !utils.CheckPassword(currentPw, user.PasswordHash) {
		return errors.New("current password is incorrect")
	}

	hash, err := utils.HashPassword(newPw)
	if err != nil {
		return err
	}

	return database.DB.Model(&user).Update("password_hash", hash).Error
}

func toUserResponse(u models.User) dto.UserResponse {
	r := dto.UserResponse{
		ID:        u.ID,
		Email:     u.Email,
		Username:  u.Username,
		Role:      string(u.Role),
		IsActive:  u.IsActive,
		CreatedAt: u.CreatedAt.Format("2006-01-02T15:04:05Z"),
	}
	if u.LastLoginAt != nil {
		s := u.LastLoginAt.Format("2006-01-02T15:04:05Z")
		r.LastLoginAt = &s
	}
	return r
}
