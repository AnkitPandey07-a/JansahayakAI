export function getProfileCompletion(userOrProfile) {
  const nestedProfile = userOrProfile?.profile;
  const source = nestedProfile
    ? { ...nestedProfile, ...Object.fromEntries(
        Object.entries(userOrProfile).filter(([, value]) => value !== undefined && value !== null)
      ) }
    : userOrProfile || {};

  const requiredFields = [
    source.fullName || source.name,
    source.email,
    source.phone || source.mobileNumber,
    source.dateOfBirth,
    source.gender,
    source.state,
    source.district,
    source.occupation,
    source.educationLevel || source.education,
    source.annualIncome,
  ];

  const completedFields = requiredFields.filter((value) => {
    if (typeof value === "boolean") return true;
    return value !== null && value !== undefined && String(value).trim() !== "";
  }).length;

  return Math.round((completedFields / requiredFields.length) * 100);
}
