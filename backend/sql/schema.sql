CREATE DATABASE IF NOT EXISTS clinic_tokens;
USE clinic_tokens;
CREATE TABLE IF NOT EXISTS users (
 id INT AUTO_INCREMENT PRIMARY KEY,
 name VARCHAR(120) NOT NULL,
 email VARCHAR(160) NOT NULL UNIQUE,
 phone VARCHAR(20) NOT NULL,
 password_hash VARCHAR(255) NOT NULL,
 role ENUM('doctor','receptionist','patient') NOT NULL DEFAULT 'patient',
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS clinics (
 id INT AUTO_INCREMENT PRIMARY KEY,
 name VARCHAR(160) NOT NULL,
 address VARCHAR(255),
 doctor_id INT NOT NULL,
 FOREIGN KEY (doctor_id) REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS appointments (
 id INT AUTO_INCREMENT PRIMARY KEY,
 clinic_id INT NOT NULL,
 patient_id INT NOT NULL,
 appointment_date DATE NOT NULL,
 token_number INT NOT NULL,
 status ENUM('waiting','serving','completed','cancelled') NOT NULL DEFAULT 'waiting',
 reason VARCHAR(500),
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 UNIQUE KEY unique_daily_token (clinic_id, appointment_date, token_number),
 FOREIGN KEY (clinic_id) REFERENCES clinics(id),
 FOREIGN KEY (patient_id) REFERENCES users(id)
);
