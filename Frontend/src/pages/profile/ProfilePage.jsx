import {
  Bell,
  BriefcaseBusiness,
  Camera,
  CheckCircle2,
  ChevronRight,
  Eye,
  EyeOff,
  Globe2,
  GraduationCap,
  IndianRupee,
  LockKeyhole,
  Mail,
  MapPin,
  Phone,
  Save,
  Settings,
  ShieldCheck,
  UserRound,
  UsersRound,
  XCircle,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { useAuth } from "../../context/AuthContext";
import userService from "../../services/userService";
import { getProfileCompletion } from "../../utils/profileCompletion";

function formatDateForInput(dateVal) {
  if (!dateVal) return "";
  try {
    const d = new Date(dateVal);
    if (Number.isNaN(d.getTime())) return "";
    return d.toISOString().split("T")[0];
  } catch {
    return "";
  }
}

const defaultProfile = {
  fullName: "",
  email: "",
  phone: "",
  dateOfBirth: "",
  gender: "",
  category: "",
  maritalStatus: "",
  disability: "No",

  state: "",
  district: "",
  city: "",
  pinCode: "",
  address: "",

  occupation: "",
  education: "",
  institution: "",
  course: "",
  annualIncome: "",
  familyMembers: "",

  language: "English",
  emailNotifications: true,
  smsNotifications: true,
  schemeRecommendations: true,
  documentReminders: true,
};

const profileTabs = [
  {
    id: "personal",
    label: "Personal Details",
    icon: UserRound,
  },
  {
    id: "education",
    label: "Education & Income",
    icon: GraduationCap,
  },
  {
    id: "preferences",
    label: "Preferences",
    icon: Settings,
  },
  {
    id: "security",
    label: "Security",
    icon: LockKeyhole,
  },
];

function buildProfileFromUser(user) {
  const fetchedProfile =
    user?.profile && typeof user.profile === "object"
      ? user.profile
      : user?.data?.profile && typeof user.data.profile === "object"
        ? user.data.profile
        : user?.data && typeof user.data === "object"
          ? user.data
          : user && typeof user === "object"
            ? user
            : {};
  const savedProfile = fetchedProfile;
  const userDetails =
    user?.data && typeof user.data === "object"
      ? user.data
      : user || {};

  const addressParts = [
    savedProfile.houseNumber,
    savedProfile.street,
    savedProfile.landmark,
    savedProfile.localBody,
  ].filter(Boolean);

  return {
    ...defaultProfile,

    fullName:
      savedProfile.fullName ||
      userDetails.name ||
      userDetails.fullName ||
      "",

    email:
      savedProfile.email ||
      userDetails.email ||
      "",

    phone:
      savedProfile.mobileNumber ||
      savedProfile.phone ||
      userDetails.phone ||
      userDetails.mobileNumber ||
      "",

    dateOfBirth:
      formatDateForInput(savedProfile.dateOfBirth),

    gender:
      normalizeGender(
        savedProfile.gender,
      ),

    category:
      savedProfile.socialCategory ||
      savedProfile.category ||
      "",

    maritalStatus:
      normalizeMaritalStatus(
        savedProfile.maritalStatus,
      ),

    disability:
      savedProfile.hasDisability === true ||
      savedProfile.hasDisability === "yes" ||
      savedProfile.disability === "Yes"
        ? "Yes"
        : "No",

    state:
      savedProfile.state ||
      "",

    district:
      savedProfile.district ||
      "",

    city:
      savedProfile.city ||
      savedProfile.localBody ||
      savedProfile.district ||
      "",

    pinCode:
      savedProfile.pinCode ||
      "",

    address:
      savedProfile.address ||
      addressParts.join(", "),

    occupation:
      savedProfile.occupation ||
      savedProfile.employmentStatus ||
      "",

    education:
      savedProfile.educationLevel ||
      savedProfile.education ||
      "",

    institution:
      savedProfile.institution ||
      "",

    course:
      savedProfile.course ||
      "",

    annualIncome:
      savedProfile.annualIncome ||
      "",

    familyMembers:
      savedProfile.familyMembers !== undefined &&
      savedProfile.familyMembers !== null
        ? String(savedProfile.familyMembers)
        : "",

    language:
      savedProfile.preferredLanguage ||
      savedProfile.language ||
      "English",

    emailNotifications:
      savedProfile.emailNotifications ??
      true,

    smsNotifications:
      savedProfile.smsNotifications ??
      true,


    schemeRecommendations:
      savedProfile.schemeRecommendations ??
      true,

    documentReminders:
      savedProfile.documentReminders ??
      true,
  };
}

function normalizeGender(value) {
  if (!value) {
    return "";
  }

  const normalizedValue =
    String(value).toLowerCase();

  if (normalizedValue === "male") {
    return "Male";
  }

  if (normalizedValue === "female") {
    return "Female";
  }

  if (normalizedValue === "other") {
    return "Other";
  }

  if (
    normalizedValue ===
    "prefer not to say"
  ) {
    return "Prefer not to say";
  }

  return value;
}

function normalizeMaritalStatus(value) {
  if (!value) {
    return "";
  }

  const normalizedValue =
    String(value).toLowerCase();

  const statusMap = {
    unmarried: "Unmarried",
    single: "Unmarried",
    married: "Married",
    widowed: "Widowed",
    divorced: "Divorced",
  };

  return statusMap[normalizedValue] || value;
}

function ProfilePage() {
  const { user, updateUser } = useAuth();

  const [profile, setProfile] = useState(() =>
    buildProfileFromUser(user),
  );

  const [savedProfile, setSavedProfile] =
    useState(() =>
      buildProfileFromUser(user),
    );

  const [activeTab, setActiveTab] =
    useState("personal");

  const [isEditing, setIsEditing] =
    useState(false);

  const [savedMessage, setSavedMessage] =
    useState("");

  const [saveError, setSaveError] =
    useState("");

  const [errors, setErrors] =
    useState({});

  useEffect(() => {
    let isMounted = true;
    userService
      .getProfile()
      .then((res) => {
        const fetchedUser =
          res?.data?.user ||
          res?.user ||
          res?.data ||
          res;
        if (isMounted && fetchedUser) {
          const freshProfile = buildProfileFromUser(fetchedUser);
          setProfile(freshProfile);
          setSavedProfile(freshProfile);
        }
      })
      .catch((err) => {
        console.warn("Could not fetch remote profile:", err?.message);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (isEditing) {
      return;
    }

    const userProfile =
      buildProfileFromUser(user);

    setProfile(userProfile);
    setSavedProfile(userProfile);
  }, [user, isEditing]);

  const profileCompletion = useMemo(() => {
    return getProfileCompletion(profile);
  }, [profile]);

  const userInitials = useMemo(() => {
    const nameParts =
      profile.fullName
        .trim()
        .split(/\s+/)
        .filter(Boolean);

    if (nameParts.length === 0) {
      return "CU";
    }

    if (nameParts.length === 1) {
      return nameParts[0]
        .slice(0, 2)
        .toUpperCase();
    }

    return `${nameParts[0][0]}${
      nameParts[nameParts.length - 1][0]
    }`.toUpperCase();
  }, [profile.fullName]);

  const handleChange = (event) => {
    const {
      name,
      value,
      type,
      checked,
    } = event.target;

    let updatedValue =
      type === "checkbox"
        ? checked
        : value;

    if (name === "phone") {
      updatedValue = value
        .replace(/\D/g, "")
        .slice(0, 10);
    }

    if (name === "pinCode") {
      updatedValue = value
        .replace(/\D/g, "")
        .slice(0, 6);
    }

    if (
      name === "annualIncome" ||
      name === "familyMembers"
    ) {
      updatedValue = value
        .replace(/\D/g, "");
    }

    setProfile((current) => ({
      ...current,
      [name]: updatedValue,
    }));

    setErrors((current) => ({
      ...current,
      [name]: "",
    }));

    setSavedMessage("");
    setSaveError("");
  };

  const validateProfile = () => {
    const nextErrors = {};

    if (activeTab === "personal") {
      if (!profile.fullName.trim()) {
        nextErrors.fullName =
          "Full name is required.";
      } else if (
        !/^[A-Za-z\s.'-]{2,60}$/.test(
          profile.fullName.trim(),
        )
      ) {
        nextErrors.fullName =
          "Enter a valid full name.";
      }

      if (!profile.email.trim()) {
        nextErrors.email =
          "Email address is required.";
      } else if (
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
          profile.email.trim(),
        )
      ) {
        nextErrors.email =
          "Enter a valid email address.";
      }

      if (!profile.phone.trim()) {
        nextErrors.phone =
          "Phone number is required.";
      } else if (
        !/^[6-9]\d{9}$/.test(
          profile.phone.trim(),
        )
      ) {
        nextErrors.phone =
          "Enter a valid 10-digit Indian mobile number.";
      }

      if (
        profile.pinCode &&
        !/^[1-9]\d{5}$/.test(
          profile.pinCode,
        )
      ) {
        nextErrors.pinCode =
          "Enter a valid 6-digit PIN code.";
      }
    }

    if (
      activeTab === "education" &&
      profile.familyMembers &&
      Number(profile.familyMembers) < 1
    ) {
      nextErrors.familyMembers =
        "Family members must be at least 1.";
    }

    if (
      activeTab === "education" &&
      profile.annualIncome &&
      Number(profile.annualIncome) < 0
    ) {
      nextErrors.annualIncome =
        "Annual income cannot be negative.";
    }

    return nextErrors;
  };

  const handleSave = async () => {
    setSaveError("");
    const validationErrors =
      validateProfile();

    if (
      Object.keys(validationErrors)
        .length > 0
    ) {
      setErrors(validationErrors);

      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });

      return;
    }

    const normalizedProfile = {
      ...profile,

      fullName:
        profile.fullName.trim(),

      email:
        profile.email
          .trim()
          .toLowerCase(),

      phone:
        profile.phone.trim(),

      district:
        profile.district.trim(),

      city:
        profile.city.trim(),

      address:
        profile.address.trim(),

      institution:
        profile.institution.trim(),

      course:
        profile.course.trim(),

      familyMembers:
        profile.familyMembers
          ? Number(
              profile.familyMembers,
            )
          : "",

      annualIncome:
        profile.annualIncome !== ""
          ? Number(
              profile.annualIncome,
            )
          : "",
    };

    const validGender = ["Male", "Female", "Other"].includes(normalizedProfile.gender)
      ? normalizedProfile.gender
      : null;

    const validCategory = ["General", "EWS", "OBC", "SC", "ST"].includes(normalizedProfile.category)
      ? normalizedProfile.category
      : null;

    const validMaritalStatus = normalizedProfile.maritalStatus === "Unmarried"
      ? "Single"
      : (["Single", "Married", "Widowed", "Divorced"].includes(normalizedProfile.maritalStatus)
          ? normalizedProfile.maritalStatus
          : null);

    const backendProfilePayload = {
      fullName: normalizedProfile.fullName || null,
      email: normalizedProfile.email || null,
      mobileNumber: normalizedProfile.phone || null,
      dateOfBirth: normalizedProfile.dateOfBirth || null,
      gender: validGender,
      annualIncome: normalizedProfile.annualIncome !== "" ? Number(normalizedProfile.annualIncome) : null,
      educationLevel: normalizedProfile.education || null,
      institution: normalizedProfile.institution || null,
      course: normalizedProfile.course || null,
      familyMembers: normalizedProfile.familyMembers !== "" ? Number(normalizedProfile.familyMembers) : null,
      socialCategory: validCategory,
      state: normalizedProfile.state || null,
      district: normalizedProfile.district || null,
      city: normalizedProfile.city || null,
      pinCode: normalizedProfile.pinCode || null,
      address: normalizedProfile.address || null,
      occupation: normalizedProfile.occupation || null,
      hasDisability: normalizedProfile.disability === "Yes" || normalizedProfile.disability === "yes",
      maritalStatus: validMaritalStatus,
    };

    try {
      await updateUser({
        profile: backendProfilePayload,
      });
    } catch (err) {
      setSaveError(
        err?.message || "Could not save your profile. Please try again.",
      );
      return;
    }

    const updatedDisplayProfile = {
      ...normalizedProfile,

      familyMembers:
        normalizedProfile.familyMembers !==
          "" &&
        normalizedProfile.familyMembers !==
          null
          ? String(
              normalizedProfile.familyMembers,
            )
          : "",

      annualIncome:
        normalizedProfile.annualIncome !==
          "" &&
        normalizedProfile.annualIncome !==
          null
          ? String(
              normalizedProfile.annualIncome,
            )
          : "",
    };

    setProfile(updatedDisplayProfile);
    setSavedProfile(
      updatedDisplayProfile,
    );

    setErrors({});
    setIsEditing(false);

    setSavedMessage(
      "Profile details updated successfully.",
    );

    window.setTimeout(() => {
      setSavedMessage("");
    }, 2500);
  };

  const handleCancel = () => {
    setProfile(savedProfile);
    setErrors({});
    setSavedMessage("");
    setIsEditing(false);
  };

  return (
    <div className="mx-auto max-w-[1500px]">
      <section
        className="relative overflow-hidden rounded-3xl p-6 text-white shadow-lg sm:p-8"
        style={{ background: 'linear-gradient(135deg, #071C40 0%, #0D2E5C 55%, #046A38 100%)' }}
      >
        {/* Tiranga strip */}
        <div
          className="absolute top-0 left-0 right-0 h-1"
          style={{ background: 'linear-gradient(to right, #FF671F 33.3%, white 33.3% 66.6%, #046A38 66.6%)' }}
        />

        <div className="grid gap-7 xl:grid-cols-[minmax(0,1fr)_350px] xl:items-center">
          <div>
            <div
              className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold"
              style={{ color: '#FFD4B8' }}
            >
              <ShieldCheck className="h-4 w-4" />
              Citizen Profile — नागरिक प्रोफ़ाइल
            </div>

            <h1 className="mt-4 text-3xl font-bold sm:text-4xl">
              Profile & Settings
            </h1>

            <p className="mt-3 max-w-3xl text-sm leading-7 sm:text-base" style={{ color: '#C8E6D4' }}>
              Keep your personal, education
              and income details updated to
              receive accurate government
              scheme recommendations.
            </p>
          </div>

          <div className="rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur">
            <div className="flex items-center gap-4">
              <div
                className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-full text-xl font-extrabold"
                style={{ background: 'linear-gradient(135deg, #FF671F, #071C40)', color: '#fff' }}
              >
                {userInitials}

                <button
                  type="button"
                  aria-label="Change profile photo"
                  className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full shadow"
                  style={{ background: '#FF671F', color: '#fff' }}
                >
                  <Camera className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="min-w-0">
                <p className="truncate text-lg font-bold">
                  {profile.fullName ||
                    "Citizen User"}
                </p>

                <p className="mt-1 truncate text-xs" style={{ color: '#C8E6D4' }}>
                  {profile.email ||
                    profile.phone ||
                    "Citizen account"}
                </p>

                <span
                  className="mt-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold"
                  style={{ background: 'rgba(4,106,56,0.35)', color: '#A7F3C6' }}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Verified Citizen
                </span>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-between">
              <span className="text-sm" style={{ color: '#C8E6D4' }}>Profile completion</span>

              <span className="text-lg font-bold">
                {profileCompletion}%
              </span>
            </div>

            <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/20">
              <div
                className="h-full rounded-full transition-all"
                style={{ width: `${profileCompletion}%`, background: profileCompletion >= 70 ? '#046A38' : '#FF671F' }}
              />
            </div>
          </div>
        </div>
      </section>

      {savedMessage && (
        <div
          className="mt-5 flex items-center gap-3 rounded-2xl border p-4"
          style={{ borderColor: '#A8D5B8', background: '#E8F5EE' }}
        >
          <CheckCircle2 className="h-5 w-5 shrink-0" style={{ color: '#046A38' }} />

          <p className="text-sm font-semibold" style={{ color: '#03502A' }}>
            {savedMessage}
          </p>
        </div>
      )}

      {saveError && (
        <div
          role="alert"
          className="mt-5 flex items-center gap-3 rounded-2xl border border-red-200 bg-red-50 p-4"
        >
          <XCircle className="h-5 w-5 shrink-0 text-red-600" />
          <p className="text-sm font-semibold text-red-700">
            {saveError}
          </p>
        </div>
      )}

      <div className="mt-6 grid gap-6 xl:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="space-y-5">
          <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
            <nav className="space-y-2">
              {profileTabs.map(
                ({
                  id,
                  label,
                  icon: Icon,
                }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setActiveTab(id);
                      setErrors({});
                    }}
                    className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-bold transition"
                    style={
                      activeTab === id
                        ? { background: '#071C40', color: '#fff' }
                        : { color: '#475569' }
                    }
                  >
                    <Icon className="h-5 w-5 shrink-0" />

                    <span className="flex-1">
                      {label}
                    </span>

                    <ChevronRight className="h-4 w-4" />
                  </button>
                ),
              )}
            </nav>
          </section>

          {/* Tip card */}
          <section
            className="rounded-3xl p-5 text-white"
            style={{ background: 'linear-gradient(135deg, #071C40, #1A3A6A)' }}
          >
            <div
              className="flex h-10 w-10 items-center justify-center rounded-xl"
              style={{ background: 'rgba(255,103,31,0.2)' }}
            >
              <ShieldCheck className="h-5 w-5" style={{ color: '#FF671F' }} />
            </div>

            <h2 className="mt-4 text-base font-bold">
              Better profile, better matches
            </h2>

            <p className="mt-2 text-sm leading-6" style={{ color: '#C8E6D4' }}>
              Complete and accurate information helps JanSahayak AI remove
              irrelevant schemes from your recommendations.
            </p>
          </section>
        </aside>

        <main className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                {
                  profileTabs.find(
                    (tab) =>
                      tab.id === activeTab,
                  )?.label
                }
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Review and manage your
                saved citizen information.
              </p>
            </div>

            {activeTab !== "security" && (
              <div className="flex gap-3">
                {isEditing && (
                  <button
                    type="button"
                    onClick={handleCancel}
                    className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                )}

                <button
                  type="button"
                  onClick={() =>
                    isEditing
                      ? handleSave()
                      : setIsEditing(true)
                  }
                  className="inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold text-white"
                  style={{ background: isEditing ? '#046A38' : '#FF671F' }}
                >
                  {isEditing ? (
                    <>
                      <Save className="h-4 w-4" />
                      Save Changes
                    </>
                  ) : (
                    "Edit Profile"
                  )}
                </button>
              </div>
            )}
          </div>

          {activeTab === "personal" && (
            <PersonalDetails
              profile={profile}
              errors={errors}
              isEditing={isEditing}
              onChange={handleChange}
            />
          )}

          {activeTab === "education" && (
            <EducationDetails
              profile={profile}
              errors={errors}
              isEditing={isEditing}
              onChange={handleChange}
            />
          )}

          {activeTab ===
            "preferences" && (
            <PreferencesSettings
              profile={profile}
              isEditing={isEditing}
              onChange={handleChange}
            />
          )}

          {activeTab === "security" && (
            <SecuritySettings />
          )}
        </main>
      </div>
    </div>
  );
}

function PersonalDetails({
  profile,
  errors,
  isEditing,
  onChange,
}) {
  return (
    <div className="mt-7 space-y-8">
      <section>
        <SectionHeading
          icon={UserRound}
          title="Basic Information"
          description="Personal information associated with your citizen account"
        />

        <div className="mt-5 grid gap-5 md:grid-cols-2">
          <ProfileField
            label="Full Name"
            icon={UserRound}
            name="fullName"
            value={profile.fullName}
            error={errors.fullName}
            isEditing={isEditing}
            onChange={onChange}
          />

          <ProfileField
            label="Email Address"
            icon={Mail}
            type="email"
            name="email"
            value={profile.email}
            error={errors.email}
            isEditing={isEditing}
            onChange={onChange}
          />

          <ProfileField
            label="Phone Number"
            icon={Phone}
            type="tel"
            name="phone"
            value={profile.phone}
            error={errors.phone}
            isEditing={isEditing}
            onChange={onChange}
          />

          <ProfileField
            label="Date of Birth"
            type="date"
            name="dateOfBirth"
            value={profile.dateOfBirth}
            isEditing={isEditing}
            onChange={onChange}
          />

          <SelectField
            label="Gender"
            name="gender"
            value={profile.gender}
            options={[
              "Male",
              "Female",
              "Other",
              "Prefer not to say",
            ]}
            isEditing={isEditing}
            onChange={onChange}
          />

          <SelectField
            label="Social Category"
            name="category"
            value={profile.category}
            options={[
              "General",
              "OBC",
              "SC",
              "ST",
              "EWS",
            ]}
            isEditing={isEditing}
            onChange={onChange}
          />

          <SelectField
            label="Marital Status"
            name="maritalStatus"
            value={profile.maritalStatus}
            options={[
              "Unmarried",
              "Married",
              "Widowed",
              "Divorced",
            ]}
            isEditing={isEditing}
            onChange={onChange}
          />

          <SelectField
            label="Person with Disability"
            name="disability"
            value={profile.disability}
            options={["No", "Yes"]}
            isEditing={isEditing}
            onChange={onChange}
          />
        </div>
      </section>

      <section>
        <SectionHeading
          icon={MapPin}
          title="Residential Address"
          description="Location used to find central and state-specific schemes"
        />

        <div className="mt-5 grid gap-5 md:grid-cols-2">
          <SelectField
            label="State"
            name="state"
            value={profile.state}
            options={[
              "Uttar Pradesh",
              "Delhi",
              "Punjab",
              "Haryana",
              "Rajasthan",
              "Bihar",
            ]}
            isEditing={isEditing}
            onChange={onChange}
          />

          <ProfileField
            label="District"
            name="district"
            value={profile.district}
            isEditing={isEditing}
            onChange={onChange}
          />

          <ProfileField
            label="City"
            name="city"
            value={profile.city}
            isEditing={isEditing}
            onChange={onChange}
          />

          <ProfileField
            label="PIN Code"
            name="pinCode"
            value={profile.pinCode}
            error={errors.pinCode}
            isEditing={isEditing}
            onChange={onChange}
          />

          <div className="md:col-span-2">
            <ProfileField
              label="Complete Address"
              name="address"
              value={profile.address}
              isEditing={isEditing}
              onChange={onChange}
            />
          </div>
        </div>
      </section>
    </div>
  );
}

function EducationDetails({
  profile,
  errors,
  isEditing,
  onChange,
}) {
  return (
    <div className="mt-7 space-y-8">
      <section>
        <SectionHeading
          icon={GraduationCap}
          title="Education Details"
          description="Used for scholarships and student-support schemes"
        />

        <div className="mt-5 grid gap-5 md:grid-cols-2">
          <SelectField
            label="Highest Education"
            name="education"
            value={profile.education}
            options={[
              "Below Class 10",
              "Class 10",
              "Class 12",
              "Diploma",
              "Undergraduate",
              "Postgraduate",
              "Doctorate",
            ]}
            isEditing={isEditing}
            onChange={onChange}
          />

          <ProfileField
            label="Institution Name"
            name="institution"
            value={profile.institution}
            isEditing={isEditing}
            onChange={onChange}
          />

          <ProfileField
            label="Current Course"
            name="course"
            value={profile.course}
            isEditing={isEditing}
            onChange={onChange}
          />

          <SelectField
            label="Occupation"
            name="occupation"
            value={profile.occupation}
            options={[
              "Student",
              "Employed",
              "Self Employed",
              "Unemployed",
              "Farmer",
              "Daily Wage Worker",
              "Homemaker",
              "Retired",
            ]}
            isEditing={isEditing}
            onChange={onChange}
          />
        </div>
      </section>

      <section>
        <SectionHeading
          icon={IndianRupee}
          title="Income & Family Details"
          description="Used to check income limits and household eligibility"
        />

        <div className="mt-5 grid gap-5 md:grid-cols-2">
          <ProfileField
            label="Annual Family Income"
            icon={IndianRupee}
            type="number"
            name="annualIncome"
            value={profile.annualIncome}
            error={errors.annualIncome}
            isEditing={isEditing}
            onChange={onChange}
          />

          <ProfileField
            label="Number of Family Members"
            icon={UsersRound}
            type="number"
            name="familyMembers"
            value={profile.familyMembers}
            error={errors.familyMembers}
            isEditing={isEditing}
            onChange={onChange}
          />
        </div>
      </section>

      <div
        className="flex items-start gap-3 rounded-2xl border p-5"
        style={{ borderColor: '#FFCBA4', background: '#FFF3ED' }}
      >
        <BriefcaseBusiness className="mt-0.5 h-5 w-5 shrink-0" style={{ color: '#FF671F' }} />

        <p className="text-sm leading-6" style={{ color: '#7C2D12' }}>
          Updating education, employment or income details may change your eligibility results and recommended schemes.
        </p>
      </div>
    </div>
  );
}

function PreferencesSettings({ profile, onChange, isEditing }) {
  return (
    <div className="mt-7 space-y-8">
      <section>
        <SectionHeading
          icon={Globe2}
          title="Language Preference"
          description="Choose the language used across JanSahayak AI"
        />

        <div className="mt-5 max-w-xs">
          <SelectField
            label="Preferred Language"
            name="language"
            value={profile.language}
            options={['English','हिन्दी','मराठी','বাংলা','தமிழ்','తెలుగు','ਪੰਜਾਬੀ','ગુજરાતી']}
            isEditing={isEditing}
            onChange={onChange}
          />
        </div>
      </section>

      <section>
        <SectionHeading
          icon={Bell}
          title="Notification Preferences"
          description="Control which alerts and reminders you receive"
        />

        <div className="mt-5 space-y-3">
          <ToggleSetting name="emailNotifications"    title="Email Notifications"       description="Receive important alerts on your registered email."  checked={profile.emailNotifications}    disabled={!isEditing} onChange={onChange} />
          <ToggleSetting name="smsNotifications"      title="SMS Notifications"         description="Receive important deadlines and updates by SMS."      checked={profile.smsNotifications}      disabled={!isEditing} onChange={onChange} />
          <ToggleSetting name="schemeRecommendations" title="Scheme Recommendations"    description="Alerts when a new scheme matches your profile."       checked={profile.schemeRecommendations} disabled={!isEditing} onChange={onChange} />
          <ToggleSetting name="documentReminders"     title="Document Expiry Reminders" description="Warnings for documents that are about to expire."     checked={profile.documentReminders}     disabled={!isEditing} onChange={onChange} />
        </div>
      </section>
    </div>
  );
}

function SecuritySettings() {
  const [currentPassword,  setCurrentPassword]  = useState("");
  const [newPassword,      setNewPassword]      = useState("");
  const [confirmPassword,  setConfirmPassword]  = useState("");
  const [errors,           setErrors]           = useState({});
  const [message,          setMessage]          = useState({ text: '', type: '' });

  const passwordStrength = useMemo(() => {
    if (!newPassword) return 0;
    let score = 0;
    if (newPassword.length >= 8)           score++;
    if (newPassword.length >= 12)          score++;
    if (/[A-Z]/.test(newPassword))         score++;
    if (/[0-9]/.test(newPassword))         score++;
    if (/[^A-Za-z0-9]/.test(newPassword)) score++;
    return score;
  }, [newPassword]);

  const strengthLabel = ['','Weak','Fair','Good','Strong','Very Strong'][passwordStrength] || '';
  const strengthColor = ['','#DC2626','#F59E0B','#FF671F','#046A38','#046A38'][passwordStrength] || '';

  const validate = () => {
    const e = {};
    if (!currentPassword)                   e.currentPassword = 'Current password is required.';
    if (!newPassword)                        e.newPassword = 'New password is required.';
    else if (newPassword.length < 8)         e.newPassword = 'Password must be at least 8 characters.';
    if (!confirmPassword)                    e.confirmPassword = 'Please confirm your new password.';
    else if (newPassword !== confirmPassword) e.confirmPassword = 'Passwords do not match.';
    return e;
  };

  const handlePasswordUpdate = () => {
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }
    setErrors({});
    setMessage({ text: 'Password updated successfully. (Backend integration will persist this change.)', type: 'success' });
    setCurrentPassword(''); setNewPassword(''); setConfirmPassword('');
    window.setTimeout(() => setMessage({ text: '', type: '' }), 4000);
  };

  return (
    <div className="mt-7 space-y-8">
      <section>
        <SectionHeading icon={LockKeyhole} title="Change Password" description="Use a strong password to protect your citizen account" />

        {message.text && (
          <div
            className="mt-5 flex items-center gap-3 rounded-2xl border p-4"
            style={
              message.type === 'success'
                ? { borderColor: '#A8D5B8', background: '#E8F5EE' }
                : { borderColor: '#FCA5A5', background: '#FEF2F2' }
            }
          >
            {message.type === 'success'
              ? <CheckCircle2 className="h-5 w-5 shrink-0" style={{ color: '#046A38' }} />
              : <XCircle className="h-5 w-5 shrink-0 text-red-600" />}
            <p className="text-sm font-semibold" style={{ color: message.type === 'success' ? '#03502A' : '#991B1B' }}>
              {message.text}
            </p>
          </div>
        )}

        <div className="mt-5 max-w-2xl space-y-5">
          <PasswordField
            label="Current Password"
            value={currentPassword}
            onChange={setCurrentPassword}
            error={errors.currentPassword}
          />

          <div>
            <PasswordField
              label="New Password"
              value={newPassword}
              onChange={setNewPassword}
              error={errors.newPassword}
            />
            {newPassword && (
              <div className="mt-2">
                <div className="flex gap-1">
                  {[1,2,3,4,5].map((i) => (
                    <div
                      key={i}
                      className="h-1.5 flex-1 rounded-full transition-all"
                      style={{ background: i <= passwordStrength ? strengthColor : '#E2E8F0' }}
                    />
                  ))}
                </div>
                <p className="mt-1 text-xs font-semibold" style={{ color: strengthColor }}>
                  {strengthLabel}
                </p>
              </div>
            )}
          </div>

          <PasswordField
            label="Confirm New Password"
            value={confirmPassword}
            onChange={setConfirmPassword}
            error={errors.confirmPassword}
          />

          {/* Password rules checklist */}
          <ul className="space-y-1.5 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs">
            {[
              { rule: newPassword.length >= 8,          text: 'At least 8 characters' },
              { rule: /[A-Z]/.test(newPassword),        text: 'At least one uppercase letter' },
              { rule: /[0-9]/.test(newPassword),        text: 'At least one number' },
              { rule: /[^A-Za-z0-9]/.test(newPassword), text: 'At least one special character' },
            ].map(({ rule, text }) => (
              <li key={text} className="flex items-center gap-2">
                <CheckCircle2
                  className="h-3.5 w-3.5 shrink-0"
                  style={{ color: rule ? '#046A38' : '#CBD5E1' }}
                />
                <span style={{ color: rule ? '#1E293B' : '#94A3B8' }}>{text}</span>
              </li>
            ))}
          </ul>

          <button
            type="button"
            onClick={handlePasswordUpdate}
            className="btn-saffron px-6 py-3 text-sm"
          >
            <LockKeyhole className="h-4 w-4" />
            Update Password
          </button>
        </div>
      </section>

      <section
        className="rounded-2xl border p-5"
        style={{ borderColor: '#A8D5B8', background: '#E8F5EE' }}
      >
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0" style={{ color: '#046A38' }} />
          <div>
            <h3 className="text-sm font-bold" style={{ color: '#03502A' }}>Account Security</h3>
            <p className="mt-2 text-sm leading-6" style={{ color: '#065F46' }}>
              Your email and phone number are verified. Backend integration will add full
              password updates, 2FA, and login-session management.
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-red-200 bg-red-50 p-5">
        <h3 className="text-sm font-bold text-red-900">Delete Account</h3>
        <p className="mt-2 text-sm leading-6 text-red-700">
          Deleting your account will permanently remove all saved schemes, documents,
          your account and personal profile data. This action cannot be undone.
        </p>
        <button
          type="button"
          className="mt-4 rounded-xl border border-red-300 px-5 py-3 text-sm font-bold text-red-700 hover:bg-red-100"
        >
          Request Account Deletion
        </button>
      </section>
    </div>
  );
}

function SectionHeading({ icon: Icon, title, description }) {
  return (
    <div className="flex items-start gap-3">
      <div
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white"
        style={{ background: '#071C40' }}
      >
        <Icon className="h-5 w-5" />
      </div>

      <div>
        <h3 className="text-lg font-bold text-slate-900">{title}</h3>
        <p className="mt-1 text-sm text-slate-500">{description}</p>
      </div>
    </div>
  );
}

function ProfileField({
  label,
  icon: Icon,
  type = "text",
  name,
  value,
  error,
  isEditing,
  onChange,
}) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-bold text-slate-700">
        {label}
      </span>

      <div className="relative">
        {Icon && (
          <Icon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        )}

        <input
          type={type}
          name={name}
          value={value ?? ""}
          disabled={!isEditing}
          onChange={onChange}
          className={`form-control ${
            Icon ? "pl-10" : ""
          } ${
            error
              ? "border-red-400 focus:border-red-500 focus:ring-red-100"
              : ""
          } disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-600`}
        />
      </div>

      {error && (
        <p className="mt-1.5 text-xs font-semibold text-red-600">
          {error}
        </p>
      )}
    </label>
  );
}

function SelectField({
  label,
  name,
  value,
  options,
  isEditing,
  onChange,
}) {
  const availableOptions =
    value &&
    !options.includes(value)
      ? [value, ...options]
      : options;

  return (
    <label className="block">
      <span className="mb-2 block text-sm font-bold text-slate-700">
        {label}
      </span>

      <select
        name={name}
        value={value ?? ""}
        disabled={!isEditing}
        onChange={onChange}
        className="form-control disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-600"
      >
        <option value="">
          Select {label.toLowerCase()}
        </option>

        {availableOptions.map(
          (option) => (
            <option
              key={option}
              value={option}
            >
              {option}
            </option>
          ),
        )}
      </select>
    </label>
  );
}

function ToggleSetting({ name, title, description, checked, disabled, onChange }) {
  return (
    <label
      className={`flex items-center justify-between gap-4 rounded-2xl border border-slate-200 p-4 transition ${
        disabled ? 'cursor-not-allowed bg-slate-50' : 'cursor-pointer bg-white hover:border-slate-300'
      }`}
    >
      <div>
        <p className="text-sm font-bold text-slate-800">{title}</p>
        <p className="mt-1 text-xs leading-5 text-slate-500">{description}</p>
      </div>

      <div className="relative shrink-0">
        <input
          type="checkbox"
          name={name}
          checked={Boolean(checked)}
          disabled={disabled}
          onChange={onChange}
          className="sr-only"
        />
        <div
          className="h-6 w-11 rounded-full transition-colors"
          style={{ background: Boolean(checked) ? '#046A38' : '#CBD5E1', opacity: disabled ? 0.5 : 1 }}
        >
          <div
            className="absolute top-1 h-4 w-4 rounded-full bg-white shadow transition-all"
            style={{ left: Boolean(checked) ? '1.375rem' : '0.25rem' }}
          />
        </div>
      </div>
    </label>
  );
}

function PasswordField({ label, value, onChange, error }) {
  const [show, setShow] = useState(false);

  return (
    <label className="block">
      <span className="mb-2 block text-sm font-bold text-slate-700">{label}</span>

      <div className="relative">
        <input
          type={show ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Enter password"
          autoComplete="new-password"
          className={`form-control pr-11 ${error ? 'border-red-400' : ''}`}
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
          aria-label={show ? 'Hide password' : 'Show password'}
        >
          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      {error && <p className="mt-1.5 text-xs font-semibold text-red-600">{error}</p>}
    </label>
  );
}

export default ProfilePage;