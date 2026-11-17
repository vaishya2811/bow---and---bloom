const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateField(name, value, isRegister) {
  switch (name) {
    case "displayName": {
      if (!value.trim()) {
        return "Please enter your name.";
      }

      if (value.trim().length < 2) {
        return "Name must contain at least 2 characters.";
      }

      if (value.trim().length > 100) {
        return "Name cannot exceed 100 characters.";
      }

      return "";
    }

    case "email": {
      if (!value.trim()) {
        return "Please enter your email address.";
      }

      if (!EMAIL_REGEX.test(value.trim())) {
        return "Please enter a valid email address.";
      }

      return "";
    }

    case "password": {
      if (!value) {
        return "Please enter your password.";
      }

      if (isRegister && value.length < 8) {
        return "Password must contain at least 8 characters.";
      }

      if (value.length > 128) {
        return "Password cannot exceed 128 characters.";
      }

      return "";
    }

    default:
      return "";
  }
}

export function validateAuthForm(formData, isRegister) {
  const errors = {};

  if (isRegister) {
    errors.displayName = validateField(
      "displayName",
      formData.displayName,
      isRegister
    );
  }

  errors.email = validateField(
    "email",
    formData.email,
    isRegister
  );

  errors.password = validateField(
    "password",
    formData.password,
    isRegister
  );

  return errors;
}