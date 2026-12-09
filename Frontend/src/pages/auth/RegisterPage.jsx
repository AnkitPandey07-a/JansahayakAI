import { useState } from "react";
import { Link, useNavigate } from "react-router";

import AdditionalDetailsStep from "../../components/auth/register/AdditionalDetailsStep";
import BasicInfoStep from "../../components/auth/register/BasicInfoStep";
import LocationStep from "../../components/auth/register/LocationStep";
import RegistrationSuccess from "../../components/auth/register/RegistrationSuccess";
import VerifyFinishStep from "../../components/auth/register/VerifyFinishStep";
import RegisterProgress from "../../components/auth/RegisterProgress";
import RegisterSidebar from "../../components/auth/RegisterSidebar";
import Logo from "../../components/common/Logo";
import { useAuth } from "../../context/AuthContext";

const initialFormData = {
  // Step 1
  fullName: "",
  mobileNumber: "",
  email: "",
  dateOfBirth: "",
  password: "",
  confirmPassword: "",
  state: "",
  district: "",
  occupation: "",
  annualIncome: "",
  citizenType: "",
  preferredLanguage: "",
  acceptedTerms: false,

  // Step 2
  houseNumber: "",
  street: "",
  landmark: "",
  pinCode: "",
  areaType: "",
  localBody: "",
  latitude: "",
  longitude: "",

  // Step 3
  gender: "",
  socialCategory: "",
  educationLevel: "",
  employmentStatus: "",
  maritalStatus: "",
  hasDisability: "",
  disabilityPercentage: "",
  familyMembers: "",
  dependents: "",
  hasRationCard: false,
  isMinorityCommunity: false,
};

function RegisterPage() {
  const navigate = useNavigate();
  const { login, register } = useAuth();

  const [currentStep, setCurrentStep] = useState(1);
  const [formData, setFormData] = useState(initialFormData);
  const [errors, setErrors] = useState({});
  const [isDetectingLocation, setIsDetectingLocation] = useState(false);
  const [otp, setOtp] = useState("");
  const [isOtpSent, setIsOtpSent] = useState(false);
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [registrationCompleted, setRegistrationCompleted] = useState(false);

  const handleOtpChange = (event) => {
    const value = event.target.value.replace(/\D/g, "").slice(0, 6);

    setOtp(value);

    setErrors((current) => ({
      ...current,
      otp: "",
    }));
  };

  const handleSendOtp = () => {
    if (isSendingOtp || isSubmitting) {
      return;
    }

    if (!/^[6-9]\d{9}$/.test(formData.mobileNumber.trim())) {
      setErrors((current) => ({
        ...current,
        otp: "A valid mobile number is required before sending OTP.",
      }));
      return;
    }

    setOtp("");
    setIsOtpSent(false);
    setIsSendingOtp(true);

    setErrors((current) => ({
      ...current,
      otp: "",
    }));

    window.setTimeout(() => {
      setIsOtpSent(true);
      setIsSendingOtp(false);

      console.log("Mock OTP sent to:", formData.mobileNumber);
      console.log("Development OTP: 123456");
    }, 1000);
  };

  const handleCreateAccount = async () => {
    if (isSubmitting) {
      return;
    }

    if (!isOtpSent) {
      setErrors((current) => ({
        ...current,
        otp: "Please request an OTP first.",
      }));
      return;
    }

    if (!otp) {
      setErrors((current) => ({
        ...current,
        otp: "OTP is required.",
      }));
      return;
    }

    if (!/^\d{6}$/.test(otp)) {
      setErrors((current) => ({
        ...current,
        otp: "Enter a valid 6-digit OTP.",
      }));
      return;
    }

    if (otp !== "123456") {
      setErrors((current) => ({
        ...current,
        otp: "Invalid OTP. For testing, use 123456.",
      }));
      return;
    }

    setErrors({});
    setIsSubmitting(true);

    try {
      await register({
        fullName: formData.fullName.trim(),
        email: formData.email.trim().toLowerCase(),
        phone: formData.mobileNumber.trim(),
        password: formData.password,
      });

      setIsSubmitting(false);
      setRegistrationCompleted(true);

      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });

      window.setTimeout(() => {
        navigate("/dashboard", {
          replace: true,
        });
      }, 1800);
    } catch (err) {
      setIsSubmitting(false);
      setErrors((current) => ({
        ...current,
        otp: err?.message || "Registration failed. Please try again.",
      }));
    }
  };

  const handleChange = (event) => {
    const { name, value, type, checked } = event.target;

    let updatedValue = type === "checkbox" ? checked : value;

    if (name === "mobileNumber") {
      updatedValue = value.replace(/\D/g, "").slice(0, 10);
    }

    if (name === "pinCode") {
      updatedValue = value.replace(/\D/g, "").slice(0, 6);
    }

    if (name === "familyMembers" || name === "dependents") {
      updatedValue = value.replace(/\D/g, "").slice(0, 2);
    }

    if (name === "disabilityPercentage") {
      updatedValue = value.replace(/\D/g, "").slice(0, 3);
    }

    setFormData((current) => {
      const nextData = {
        ...current,
        [name]: updatedValue,
      };

      if (name === "state") {
        nextData.district = "";
      }

      if (name === "hasDisability" && updatedValue !== "yes") {
        nextData.disabilityPercentage = "";
      }

      return nextData;
    });

    setErrors((current) => ({
      ...current,
      [name]: "",
      ...(name === "hasDisability" ? { disabilityPercentage: "" } : {}),
    }));
  };

  const validateBasicInfo = () => {
    const nextErrors = {};

    if (!formData.fullName.trim()) {
      nextErrors.fullName = "Full name is required.";
    } else if (!/^[A-Za-z\s.'-]{2,60}$/.test(formData.fullName.trim())) {
      nextErrors.fullName = "Enter a valid full name.";
    }

    if (!formData.mobileNumber.trim()) {
      nextErrors.mobileNumber = "Mobile number is required.";
    } else if (!/^[6-9]\d{9}$/.test(formData.mobileNumber.trim())) {
      nextErrors.mobileNumber = "Enter a valid 10-digit Indian mobile number.";
    }

    if (!formData.email.trim()) {
      nextErrors.email = "Email address is required.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      nextErrors.email = "Enter a valid email address.";
    }

    if (!formData.dateOfBirth) {
      nextErrors.dateOfBirth = "Date of birth is required.";
    } else {
      const birthDate = new Date(formData.dateOfBirth);
      const today = new Date();

      if (birthDate > today) {
        nextErrors.dateOfBirth = "Date of birth cannot be in the future.";
      }
    }

    if (!formData.password) {
      nextErrors.password = "Password is required.";
    } else if (formData.password.length < 8) {
      nextErrors.password = "Password must contain at least 8 characters.";
    } else if (!/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(formData.password)) {
      nextErrors.password = "Use uppercase, lowercase and at least one number.";
    }

    if (!formData.confirmPassword) {
      nextErrors.confirmPassword = "Please confirm your password.";
    } else if (formData.confirmPassword !== formData.password) {
      nextErrors.confirmPassword = "Passwords do not match.";
    }

    if (!formData.state) {
      nextErrors.state = "Please select your state.";
    }

    if (!formData.district) {
      nextErrors.district = "Please select your district.";
    }

    if (!formData.occupation) {
      nextErrors.occupation = "Please select your occupation.";
    }

    if (!formData.annualIncome) {
      nextErrors.annualIncome = "Please select annual income.";
    }

    if (!formData.citizenType) {
      nextErrors.citizenType = "Please select citizen type.";
    }

    if (!formData.preferredLanguage) {
      nextErrors.preferredLanguage = "Please select your preferred language.";
    }

    if (!formData.acceptedTerms) {
      nextErrors.acceptedTerms =
        "You must accept the terms and privacy policy.";
    }

    return nextErrors;
  };

  const validateLocation = () => {
    const nextErrors = {};

    const houseNumber = formData.houseNumber?.trim() || "";
    const street = formData.street?.trim() || "";
    const landmark = formData.landmark?.trim() || "";
    const pinCode = formData.pinCode?.trim() || "";
    const localBody = formData.localBody?.trim() || "";

    if (!houseNumber) {
      nextErrors.houseNumber = "House or flat number is required.";
    } else if (houseNumber.length > 50) {
      nextErrors.houseNumber = "House number is too long.";
    }

    if (!street) {
      nextErrors.street = "Street or locality is required.";
    } else if (street.length < 3) {
      nextErrors.street = "Enter a valid street or locality.";
    }

    if (landmark.length > 100) {
      nextErrors.landmark = "Landmark must be below 100 characters.";
    }

    if (!pinCode) {
      nextErrors.pinCode = "PIN code is required.";
    } else if (!/^[1-9][0-9]{5}$/.test(pinCode)) {
      nextErrors.pinCode = "Enter a valid 6-digit Indian PIN code.";
    }

    if (!formData.areaType) {
      nextErrors.areaType = "Please select the area type.";
    }

    if (!localBody) {
      nextErrors.localBody =
        "Village, ward or municipality information is required.";
    }

    return nextErrors;
  };

  const validateAdditionalDetails = () => {
    const nextErrors = {};

    if (!formData.gender) {
      nextErrors.gender = "Please select your gender.";
    }

    if (!formData.socialCategory) {
      nextErrors.socialCategory = "Please select your social category.";
    }

    if (!formData.educationLevel) {
      nextErrors.educationLevel = "Please select your education level.";
    }

    if (!formData.employmentStatus) {
      nextErrors.employmentStatus = "Please select your employment status.";
    }

    if (!formData.maritalStatus) {
      nextErrors.maritalStatus = "Please select your marital status.";
    }

    if (!formData.hasDisability) {
      nextErrors.hasDisability = "Please select a disability option.";
    }

    const familyMembers = Number(formData.familyMembers);
    const dependents = Number(formData.dependents);

    if (!formData.familyMembers) {
      nextErrors.familyMembers = "Family member count is required.";
    } else if (
      !Number.isInteger(familyMembers) ||
      familyMembers < 1 ||
      familyMembers > 30
    ) {
      nextErrors.familyMembers = "Family members must be between 1 and 30.";
    }

    if (formData.dependents === "") {
      nextErrors.dependents = "Dependent count is required.";
    } else if (
      !Number.isInteger(dependents) ||
      dependents < 0 ||
      dependents > 30
    ) {
      nextErrors.dependents = "Dependents must be between 0 and 30.";
    } else if (formData.familyMembers && dependents > familyMembers) {
      nextErrors.dependents = "Dependents cannot exceed total family members.";
    }

    if (formData.hasDisability === "yes") {
      const percentage = Number(formData.disabilityPercentage);

      if (!formData.disabilityPercentage) {
        nextErrors.disabilityPercentage = "Disability percentage is required.";
      } else if (
        !Number.isInteger(percentage) ||
        percentage < 1 ||
        percentage > 100
      ) {
        nextErrors.disabilityPercentage =
          "Percentage must be between 1 and 100.";
      }
    }

    return nextErrors;
  };

  const handleAdditionalDetailsContinue = (event) => {
    event.preventDefault();

    const validationErrors = validateAdditionalDetails();

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);

      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });

      return;
    }

    setErrors({});
    setOtp("");
    setIsOtpSent(false);
    setCurrentStep(4);

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });

    console.log("Registration Step 3:", formData);
  };

  const handleLocationContinue = (event) => {
    event.preventDefault();

    const validationErrors = validateLocation();

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);

      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });

      return;
    }

    setErrors({});
    setCurrentStep(3);

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });

    console.log("Registration Step 2:", formData);
  };

  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      setErrors((current) => ({
        ...current,
        location: "Location detection is not supported by this browser.",
      }));

      return;
    }

    setIsDetectingLocation(true);

    setErrors((current) => ({
      ...current,
      location: "",
    }));

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const latitude = position.coords.latitude.toFixed(6);
        const longitude = position.coords.longitude.toFixed(6);

        setFormData((current) => ({
          ...current,
          latitude,
          longitude,
        }));

        setIsDetectingLocation(false);
      },
      (error) => {
        let message = "Unable to detect your current location.";

        if (error.code === error.PERMISSION_DENIED) {
          message =
            "Location permission was denied. Please allow location access.";
        }

        if (error.code === error.POSITION_UNAVAILABLE) {
          message = "Your current location is unavailable.";
        }

        if (error.code === error.TIMEOUT) {
          message = "Location request timed out. Please try again.";
        }

        setErrors((current) => ({
          ...current,
          location: message,
        }));

        setIsDetectingLocation(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      },
    );
  };

  const handleBasicInfoContinue = (event) => {
    event.preventDefault();

    const validationErrors = validateBasicInfo();

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);

      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });

      return;
    }

    setErrors({});
    setCurrentStep(2);

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });

    console.log("Registration Step 1:", formData);
  };

  return (
    <main className="min-h-screen bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-slate-50 via-slate-100 to-blue-50/30 p-3 sm:p-5 lg:p-8">
      <section className="mx-auto grid min-h-[calc(100vh-3rem)] max-w-7xl overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-[0_20px_50px_rgba(0,0,0,0.05)] lg:grid-cols-[340px_1fr]">
        <RegisterSidebar />

        <section className="px-5 py-8 sm:px-10 lg:px-14 bg-slate-50/10">
          <div className="mx-auto max-w-4xl">
            <div className="mb-8 lg:hidden">
              <Logo />
            </div>

            {!registrationCompleted && (
              <RegisterProgress currentStep={currentStep} />
            )}

            {currentStep === 1 && (
              <>
                <div className="mt-9">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-blue-700">
                    Step 1 of 4
                  </p>

                  <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">
                    Let&apos;s get started
                  </h1>

                  <p className="mt-2 text-sm leading-relaxed text-slate-500">
                    Enter your basic details to create your JanSahayak AI
                    account.
                  </p>
                </div>

                <BasicInfoStep
                  formData={formData}
                  errors={errors}
                  onChange={handleChange}
                  onContinue={handleBasicInfoContinue}
                />
              </>
            )}

            {currentStep === 2 && (
              <>
                <div className="mt-9">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-blue-700">
                    Step 2 of 4
                  </p>

                  <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">
                    Add your location
                  </h1>

                  <p className="mt-2 text-sm leading-relaxed text-slate-500">
                    Enter your residential location to receive state and
                    district-specific government assistance.
                  </p>
                </div>

                <LocationStep
                  formData={formData}
                  errors={errors}
                  onChange={handleChange}
                  onBack={() => {
                    setErrors({});
                    setCurrentStep(1);

                    window.scrollTo({
                      top: 0,
                      behavior: "smooth",
                    });
                  }}
                  onContinue={handleLocationContinue}
                  onDetectLocation={handleDetectLocation}
                  isDetectingLocation={isDetectingLocation}
                />
              </>
            )}

            {currentStep === 3 && (
              <>
                <div className="mt-9">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-blue-700">
                    Step 3 of 4
                  </p>

                  <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">
                    Tell us more about yourself
                  </h1>

                  <p className="mt-2 text-sm leading-relaxed text-slate-500">
                    These details help JanSahayak AI recommend government
                    schemes relevant to your profile.
                  </p>
                </div>

                <AdditionalDetailsStep
                  formData={formData}
                  errors={errors}
                  onChange={handleChange}
                  onBack={() => {
                    setErrors({});
                    setCurrentStep(2);

                    window.scrollTo({
                      top: 0,
                      behavior: "smooth",
                    });
                  }}
                  onContinue={handleAdditionalDetailsContinue}
                />
              </>
            )}
            {currentStep === 4 && !registrationCompleted && (
              <>
                <div className="mt-9">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-blue-700">
                    Step 4 of 4
                  </p>

                  <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">
                    Review and verify
                  </h1>

                  <p className="mt-2 text-sm leading-relaxed text-slate-500">
                    Review your information and verify your mobile number to
                    complete registration.
                  </p>
                </div>

                <VerifyFinishStep
                  formData={formData}
                  errors={errors}
                  otp={otp}
                  onOtpChange={handleOtpChange}
                  onBack={() => {
                    setErrors({});
                    setOtp("");
                    setIsOtpSent(false);
                    setIsSendingOtp(false);
                    setCurrentStep(3);

                    window.scrollTo({
                      top: 0,
                      behavior: "smooth",
                    });
                  }}
                  onSendOtp={handleSendOtp}
                  onSubmit={handleCreateAccount}
                  isOtpSent={isOtpSent}
                  isSendingOtp={isSendingOtp}
                  isSubmitting={isSubmitting}
                />
              </>
            )}

            {registrationCompleted && (
              <RegistrationSuccess fullName={formData.fullName} />
            )}

            {!registrationCompleted && (
              <>
                <p className="mt-8 text-center text-sm text-slate-600">
                  Already have an account?{" "}
                  <Link
                    to="/login"
                    className="font-bold text-blue-700 hover:text-blue-800 hover:underline"
                  >
                    Sign In
                  </Link>
                </p>

                <div className="mt-5 rounded-xl bg-slate-50 border border-slate-100/60 px-4 py-3 text-center text-xs text-slate-500 leading-relaxed">
                  Your information is securely stored and will only be used to
                  provide personalized citizen assistance.
                </div>
              </>
            )}
          </div>
        </section>
      </section>
    </main>
  );
}

export default RegisterPage;
