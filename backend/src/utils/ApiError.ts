class ApiError extends Error {
  statusCode: number;
  errors: any[];
  stackTrace?: string;

  constructor(
    statusCode: number,
    message: string,
    errors: any[] = [],
    stack = ""
  ) {
    super(message);
    this.statusCode = statusCode;
    this.errors = errors;

    if (stack) {
      this.stackTrace = stack;
    } else {
      Error.captureStackTrace(this, this.constructor);
    }
  }
}

export { ApiError };
