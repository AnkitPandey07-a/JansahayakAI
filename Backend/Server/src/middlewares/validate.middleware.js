const validate = (schema, source = "body") => {
  return (req, res, next) => {
    const { error, value } = schema.validate(req[source], {
      abortEarly: false,
      stripUnknown: true,
    });

    if (error) {
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: error.details.map((err) => err.message),
      });
    }

    if (source === "body") {
      req.body = value;
    } else {
      req[`validated${source[0].toUpperCase()}${source.slice(1)}`] = value;
    }

    next();
  };
};

export default validate;