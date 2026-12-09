import { ApiError } from "../utils/ApiError.js";

const errorHandler = (err, req, res, next) => {
  let error = err;

  if (error?.code === 11000) {
    error = new ApiError(409, "A record with the provided unique value already exists");
  } else if (error?.name === "ValidationError") {
    error = new ApiError(400, "Request validation failed");
  }

  if (!(error instanceof ApiError)) {
    const statusCode = Number.isInteger(error.statusCode) ? error.statusCode : 500;
    error = new ApiError(
      statusCode,
      statusCode >= 500 ? "Internal Server Error" : error.message || "Request failed"
    );
  }

  return res.status(error.statusCode).json({
    success: error.success,
    message: error.message,
    errors: error.errors,
    data: error.data,
  });
};

export default errorHandler;