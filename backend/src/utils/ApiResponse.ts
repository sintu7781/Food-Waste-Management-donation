class ApiResponse<T> {
  success: boolean;
  statusCode: number;
  data?: T;
  message: string;

  constructor(statusCode: number, data?: T, message: string = "") {
    this.success = statusCode >= 200 && statusCode < 300;
    this.message = message;
    this.data = data;
    this.statusCode = statusCode;
  }
}

export { ApiResponse };
