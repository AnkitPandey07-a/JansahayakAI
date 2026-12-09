import { ApiError } from "../utils/ApiError.js";

const notFoundHandler = (req, res, next) => {
  const error = new ApiError(404, `Route Not Found - ${req.originalUrl}`);
  next(error);
};

export default notFoundHandler;
