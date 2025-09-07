import { PrismaStringInput } from "../types/prisma";

export function extractPrismaStringValue(
  input: PrismaStringInput
): string | null {
  if (input === undefined || input === null) {
    return null;
  }

  if (typeof input === "string") {
    return input;
  }

  if (input && typeof input === "object") {
    if ("set" in input && typeof input.set === "string") {
      return input.set;
    }
    if ("create" in input && typeof input.create === "string") {
      return input.create;
    }
    if ("connect" in input && typeof input.connect === "string") {
      return input.connect;
    }
  }

  return null;
}

export function normalizePrismaString(
  input: PrismaStringInput,
  fieldName: string,
  maxLength: number
): string {
  const value = extractPrismaStringValue(input);

  if (!value) {
    throw new Error(`${fieldName} is required`);
  }

  const trimmedValue = value.trim();

  if (trimmedValue.length === 0) {
    throw new Error(`${fieldName} cannot be empty`);
  }

  if (trimmedValue.length > maxLength) {
    throw new Error(
      `${fieldName} exceeds maximum length of ${maxLength} characters`
    );
  }

  return trimmedValue;
}

export function toPrismaLowerCase(
  input: PrismaStringInput,
  maxLength: number
): string | null {
  try {
    const value = extractPrismaStringValue(input);
    return value ? value.trim().toLowerCase().substring(0, maxLength) : null;
  } catch {
    return null;
  }
}
