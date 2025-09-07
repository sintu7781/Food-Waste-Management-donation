import { PrismaStringInput } from "../types/prisma";
import {
  extractPrismaStringValue,
  normalizePrismaString,
} from "../utils/prisma-helpers";

export class UserValidationService {
  private static readonly USERNAME_MAX_LENGTH = 32;
  private static readonly EMAIL_MAX_LENGTH = 254;
  private static readonly PHONE_MAX_LENGTH = 20;
  private static readonly FULLNAME_MAX_LENGTH = 100;
  private static readonly AVATAR_URL_MAX_LENGTH = 512;
  private static readonly TWO_FACTOR_SECRET_MAX_LENGTH = 255;

  static validateUsername(usernameInput: PrismaStringInput): string {
    const username = normalizePrismaString(
      usernameInput,
      "Username",
      this.USERNAME_MAX_LENGTH
    );

    if (username.length < 3) {
      throw new Error("Username must be at least 3 characters");
    }

    const usernameRegex = /^[a-zA-Z0-9_\-\.]+$/;
    if (!usernameRegex.test(username)) {
      throw new Error(
        "Username can only contain letters, numbers, underscores, hyphens, and dots"
      );
    }

    return username.substring(0, this.USERNAME_MAX_LENGTH);
  }

  static validateEmail(emailInput: PrismaStringInput): string {
    const email = normalizePrismaString(
      emailInput,
      "Email",
      this.EMAIL_MAX_LENGTH
    );

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      throw new Error("Invalid email format");
    }

    return email.substring(0, this.EMAIL_MAX_LENGTH);
  }

  static validatePhone(phoneInput: PrismaStringInput): string | null {
    if (phoneInput === undefined || phoneInput === null) {
      return null;
    }

    const phone = normalizePrismaString(
      phoneInput,
      "Phone",
      this.PHONE_MAX_LENGTH
    );

    const phoneRegex = /^[\+]?[1-9][\d]{0,15}$/;
    if (!phoneRegex.test(phone.replace(/[\s\-\(\)]/g, ""))) {
      throw new Error("Invalid phone number format");
    }

    return phone;
  }

  static validateFullName(fullNameInput: PrismaStringInput): string | null {
    if (fullNameInput === undefined || fullNameInput === null) {
      return null;
    }

    return normalizePrismaString(
      fullNameInput,
      "Full name",
      this.FULLNAME_MAX_LENGTH
    );
  }

  static validateAvatarUrl(avatarUrlInput: PrismaStringInput): string | null {
    if (avatarUrlInput === undefined || avatarUrlInput === null) {
      return null;
    }

    const avatarUrl = normalizePrismaString(
      avatarUrlInput,
      "Avatar URL",
      this.AVATAR_URL_MAX_LENGTH
    );

    const urlRegex = /^(https?|ftp):\/\/[^\s/$.?#].[^\s]*$/i;
    if (!urlRegex.test(avatarUrl)) {
      throw new Error("Invalid avatar URL format");
    }

    return avatarUrl;
  }

  static validateTwoFactorSecret(
    twoFactorSecretInput: PrismaStringInput
  ): string | null {
    if (twoFactorSecretInput === undefined || twoFactorSecretInput === null) {
      return null;
    }

    return normalizePrismaString(
      twoFactorSecretInput,
      "Two-factor secret",
      this.TWO_FACTOR_SECRET_MAX_LENGTH
    );
  }

  static validateAndTruncateAllFields(data: any): void {
    if (data.username !== undefined && data.username !== null) {
      data.username = this.validateAndTruncateString(
        data.username,
        "Username",
        this.USERNAME_MAX_LENGTH,
        false
      );
      data.usernameLower = data.username.toLowerCase();
    }

    if (data.email !== undefined && data.email !== null) {
      data.email = this.validateAndTruncateString(
        data.email,
        "Email",
        this.EMAIL_MAX_LENGTH,
        false
      );
      data.emailLower = data.email.toLowerCase();
    }

    if (data.phone !== undefined && data.phone !== null) {
      data.phone = this.validateAndTruncateString(
        data.phone,
        "Phone",
        this.PHONE_MAX_LENGTH,
        true
      );
    }

    if (data.fullName !== undefined && data.fullName !== null) {
      data.fullName = this.validateAndTruncateString(
        data.fullName,
        "Full name",
        this.FULLNAME_MAX_LENGTH,
        true
      );
    }

    if (data.avatarUrl !== undefined && data.avatarUrl !== null) {
      data.avatarUrl = this.validateAndTruncateString(
        data.avatarUrl,
        "Avatar URL",
        this.AVATAR_URL_MAX_LENGTH,
        true
      );
    }

    if (data.twoFactorSecret !== undefined && data.twoFactorSecret !== null) {
      data.twoFactorSecret = this.validateAndTruncateString(
        data.twoFactorSecret,
        "Two-factor secret",
        this.TWO_FACTOR_SECRET_MAX_LENGTH,
        true
      );
    }

    Object.keys(data).forEach((key) => {
      if (typeof data[key] === "string") {
        // Generic truncation for any string field not explicitly handled
        data[key] = data[key].substring(0, 255); // Safe default
      }
    });
  }

  static validateAndTruncateString(
    input: PrismaStringInput,
    fieldName: string,
    maxLength: number,
    optional: boolean = false
  ): string | null {
    if (input === undefined || input === null) {
      return optional ? null : "";
    }

    const value = extractPrismaStringValue(input);
    if (!value && !optional) {
      throw new Error(`${fieldName} is required`);
    }

    if (!value) return null;

    const trimmedValue = value.trim();
    if (trimmedValue.length === 0 && !optional) {
      throw new Error(`${fieldName} cannot be empty`);
    }

    return trimmedValue.substring(0, maxLength);
  }
}
