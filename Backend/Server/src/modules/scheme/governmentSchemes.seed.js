import mongoose from "mongoose";
import Scheme from "./scheme.model.js";
import { User } from "../user/user.model.js";
import { ROLES } from "../../constants/roles.js";

export const GOVERNMENT_SCHEMES = [
  {
    title: "Ayushman Bharat - PM-JAY",
    slug: "ayushman-bharat-pm-jay",
    description: "Health assurance scheme providing eligible beneficiary families with secondary and tertiary hospitalisation coverage.",
    ministry: "National Health Authority",
    category: "Healthcare",
    benefits: ["Health insurance coverage for eligible beneficiary families", "Cashless access to empanelled public and private hospitals"],
    requiredDocuments: ["Aadhaar", "Ration Card", "Family Identity Document", "Mobile Number"],
    applicationMode: "Both",
    applicationLink: "https://pmjay.gov.in",
    applicationProcess: ["Check beneficiary eligibility", "Visit an authorised common service centre or empanelled hospital", "Complete beneficiary verification"],
    officialSources: [{ title: "Official PM-JAY website", url: "https://pmjay.gov.in" }],
  },
  {
    title: "Pradhan Mantri Awas Yojana - Gramin",
    slug: "pradhan-mantri-awas-yojana-gramin",
    description: "Central assistance for eligible rural households to construct or upgrade a pucca house.",
    ministry: "Ministry of Rural Development",
    category: "Housing",
    benefits: ["Central assistance for housing", "Support for basic household amenities"],
    requiredDocuments: ["Aadhaar", "Job Card or Employment Record", "Bank Account Details", "Land Ownership or Residence Record"],
    applicationMode: "Offline",
    applicationLink: "https://pmayg.nic.in",
    applicationProcess: ["Verify eligibility in the Socio-Economic Caste Census records", "Complete application through the designated rural administration process", "Receive beneficiary approval and phased assistance"],
    officialSources: [{ title: "Official PMAY-G website", url: "https://pmayg.nic.in" }],
  },
  {
    title: "Pradhan Mantri Awas Yojana - Urban",
    slug: "pradhan-mantri-awas-yojana-urban",
    description: "Housing support for eligible urban households through affordable housing components.",
    ministry: "Ministry of Housing and Urban Affairs",
    category: "Housing",
    benefits: ["Interest subsidy or central assistance for eligible affordable housing", "Support through approved housing components"],
    requiredDocuments: ["Aadhaar", "Income Proof", "Residence Proof", "Bank Account Details"],
    applicationMode: "Both",
    applicationLink: "https://pmay-urban.gov.in",
    applicationProcess: ["Check applicable urban housing component", "Apply through a common service centre or designated authority", "Complete verification and lender or housing authority approval"],
    officialSources: [{ title: "Official PMAY-U website", url: "https://pmay-urban.gov.in" }],
  },
  {
    title: "Pradhan Mantri Ujjwala Yojana",
    slug: "pradhan-mantri-ujjwala-yojana",
    description: "Release of LPG connections to eligible women from poor households.",
    ministry: "Ministry of Petroleum and Natural Gas",
    category: "Women",
    benefits: ["LPG connection support for eligible women", "Access to clean cooking fuel"],
    requiredDocuments: ["Aadhaar", "Ration Card", "Bank Account Details", "Age and Residence Proof"],
    applicationMode: "Both",
    applicationLink: "https://pmuy.gov.in",
    applicationProcess: ["Check eligibility", "Apply through an authorised LPG distributor", "Complete KYC and verification"],
    officialSources: [{ title: "Official PMUY website", url: "https://pmuy.gov.in" }],
  },
  {
    title: "Sukanya Samriddhi Yojana",
    slug: "sukanya-samriddhi-yojana",
    description: "Small-savings scheme for the girl child with specified deposit, maturity and tax-benefit provisions.",
    ministry: "Department of Economic Affairs",
    category: "Financial Assistance",
    benefits: ["Tax-benefit small-savings account", "Long-term savings maturity for the girl child"],
    requiredDocuments: ["Birth Certificate", "Identity Proof", "Address Proof", "Parent or Guardian Identity Proof"],
    applicationMode: "Offline",
    applicationLink: "https://www.india.gov.in/spotlight/sukanya-samriddhi-yojana",
    applicationProcess: ["Open an account at an authorised post office or bank", "Submit required KYC documents", "Make deposits according to the scheme rules"],
    officialSources: [{ title: "Government information page", url: "https://www.india.gov.in/spotlight/sukanya-samriddhi-yojana" }],
  },
  {
    title: "Atal Pension Yojana",
    slug: "atal-pension-yojana",
    description: "Voluntary pension scheme focused on providing guaranteed pension after age 60 to eligible subscribers.",
    ministry: "Department of Financial Services",
    category: "Pension",
    benefits: ["Guaranteed pension subject to scheme contribution terms", "Nominee benefits"],
    requiredDocuments: ["Aadhaar", "Bank Account Details", "Mobile Number"],
    applicationMode: "Both",
    applicationLink: "https://www.npscra.nsdl.co.in/scheme-details.php",
    applicationProcess: ["Visit an authorised bank or pension service provider", "Select the contribution and pension option", "Complete KYC and recurring contribution setup"],
    officialSources: [{ title: "Official APY scheme information", url: "https://www.npscra.nsdl.co.in/scheme-details.php" }],
  },
  {
    title: "Pradhan Mantri Mudra Yojana",
    slug: "pradhan-mantri-mudra-yojana",
    description: "Collateral-free loans through participating financial institutions for eligible non-corporate small businesses.",
    ministry: "Department of Financial Services",
    category: "Business",
    benefits: ["Access to Shishu, Kishore or Tarun loan categories", "Loans for eligible income-generating micro enterprises"],
    requiredDocuments: ["Identity Proof", "Address Proof", "Business Proof", "Bank Account Details"],
    applicationMode: "Both",
    applicationLink: "https://www.mudra.org.in",
    applicationProcess: ["Prepare a basic business plan", "Apply through an eligible bank or financial institution", "Complete institution appraisal and verification"],
    officialSources: [{ title: "Official MUDRA website", url: "https://www.mudra.org.in" }],
  },
  {
    title: "Mahatma Gandhi National Rural Employment Guarantee Scheme",
    slug: "mahatma-gandhi-national-rural-employment-guarantee-scheme",
    description: "Legal guarantee of rural employment for willing adult members of registered households.",
    ministry: "Ministry of Rural Development",
    category: "Employment",
    benefits: ["Employment opportunities for rural households", "Wage payment through approved work programmes"],
    requiredDocuments: ["Identity Proof", "Residence Proof", "Bank Account Details", "Job Card"],
    applicationMode: "Offline",
    applicationLink: "https://nrega.nic.in",
    applicationProcess: ["Apply for registration through the local gram panchayat", "Receive a Job Card", "Request work and participate in approved projects"],
    officialSources: [{ title: "Official MGNREGS website", url: "https://nrega.nic.in" }],
  },
  {
    title: "PM Vishwakarma Scheme",
    slug: "pm-vishwakarma-scheme",
    description: "Integrated support for traditional artisans and craftspeople in recognised trades.",
    ministry: "Ministry of Micro, Small and Medium Enterprises",
    category: "Skill Development",
    benefits: ["Recognition, skill support, toolkit assistance and credit support subject to scheme provisions"],
    requiredDocuments: ["Aadhaar", "Identity and Residence Proof", "Bank Account Details", "Trade-Related Certificate or Verification"],
    applicationMode: "Both",
    applicationLink: "https://pmvishwakarma.gov.in",
    applicationProcess: ["Submit an application through an authorised centre or portal", "Complete identity and trade verification", "Receive approved training or credit support"],
    officialSources: [{ title: "Official PM Vishwakarma website", url: "https://pmvishwakarma.gov.in" }],
  },
  {
    title: "PM Surya Ghar: Muft Bijli Yojana",
    slug: "pm-surya-ghar-muft-bijli-yojana",
    description: "Residential rooftop solar support to reduce electricity costs for eligible households.",
    ministry: "Ministry of New and Renewable Energy",
    category: "Other",
    benefits: ["Central financial assistance for eligible residential rooftop solar systems", "Reduced electricity bills"],
    requiredDocuments: ["Aadhaar", "Electricity Consumer Number", "Bank Account Details", "Residence Ownership or Authorisation Proof"],
    applicationMode: "Online",
    applicationLink: "https://pmsuryaghar.gov.in",
    applicationProcess: ["Register for rooftop solar through the official portal", "Complete DISCOM feasibility and vendor selection", "Install, inspect and receive approved subsidy benefit"],
    officialSources: [{ title: "Official PM Surya Ghar portal", url: "https://pmsuryaghar.gov.in" }],
  },
  {
    title: "National Social Assistance Programme",
    slug: "national-social-assistance-programme",
    description: "Social assistance programme covering eligible old-age, widow and disability beneficiaries under central and state administration.",
    ministry: "Ministry of Rural Development",
    category: "Social Welfare",
    benefits: ["Monthly pension support for eligible beneficiaries", "Benefits under the applicable NSAP component"],
    requiredDocuments: ["Aadhaar", "Age or Disability Proof", "Residence Proof", "Bank Account Details"],
    applicationMode: "Both",
    applicationLink: "https://nsap.nic.in",
    applicationProcess: ["Determine eligibility for the applicable NSAP component", "Apply through the designated social welfare authority", "Complete verification and pension processing"],
    officialSources: [{ title: "Official NSAP website", url: "https://nsap.nic.in" }],
  },
  {
    title: "Janani Suraksha Yojana",
    slug: "janani-suraksha-yojana",
    description: "Conditional cash assistance for pregnant women to encourage institutional delivery and improve maternal and newborn health.",
    ministry: "Ministry of Health and Family Welfare",
    category: "Women",
    benefits: ["Cash assistance for institutional delivery", "Support for antenatal and postnatal care"],
    requiredDocuments: ["Aadhaar", "Maternity Record", "Bank Account Details", "Residence Proof"],
    applicationMode: "Offline",
    applicationLink: "https://nhm.gov.in/index1.php?lang=1&level=2&sublinkid=842&lid=218",
    applicationProcess: ["Register pregnancy at an approved health facility", "Complete antenatal check-ups", "Receive approved assistance after institutional delivery"],
    officialSources: [{ title: "Official National Health Mission page", url: "https://nhm.gov.in/index1.php?lang=1&level=2&sublinkid=842&lid=218" }],
  },
  {
    title: "National Scholarship Portal - Post Matric Scholarship",
    slug: "post-matric-scholarship",
    description: "Scholarship support for eligible students studying after the matriculation level.",
    ministry: "Department of Higher Education",
    category: "Scholarship",
    benefits: ["Financial support for tuition and academic expenses", "Maintenance allowance subject to eligibility and state rules"],
    requiredDocuments: ["Aadhaar", "Income Certificate", "Caste Certificate", "Previous Academic Records"],
    applicationMode: "Online",
    applicationLink: "https://scholarships.gov.in",
    applicationProcess: ["Register on the National Scholarship Portal", "Submit the application and academic details", "Complete institution and state verification"],
    officialSources: [{ title: "National Scholarship Portal", url: "https://scholarships.gov.in" }],
  },
  {
    title: "Pradhan Mantri Fasal Bima Yojana",
    slug: "pradhan-mantri-fasal-bima-yojana",
    description: "Crop insurance scheme providing affordable risk cover against crop loss from notified natural and local risks.",
    ministry: "Ministry of Agriculture and Farmers Welfare",
    category: "Agriculture",
    benefits: ["Affordable crop insurance premium", "Compensation for eligible crop loss"],
    requiredDocuments: ["Aadhaar", "Land Records", "Bank Account Details", "Sowing Certificate"],
    applicationMode: "Both",
    applicationLink: "https://pmfby.gov.in",
    applicationProcess: ["Check crop notification and eligibility", "Apply through the portal, bank or designated insurer", "Complete field verification and claim processing"],
    officialSources: [{ title: "Official PMFBY website", url: "https://pmfby.gov.in" }],
  },
  {
    title: "Kisan Credit Card Scheme",
    slug: "kisan-credit-card-scheme",
    description: "Short-term credit support for farmers to meet agricultural and allied activity expenses.",
    ministry: "Department of Financial Services",
    category: "Agriculture",
    benefits: ["Timely agricultural working-capital credit", "Interest subvention subject to scheme terms"],
    requiredDocuments: ["Aadhaar", "Land or Tenancy Records", "Identity and Address Proof", "Bank Account Details"],
    applicationMode: "Both",
    applicationLink: "https://www.myscheme.gov.in/schemes/kcc",
    applicationProcess: ["Check eligibility and required documents", "Apply through a bank or Common Service Centre", "Complete credit appraisal and KCC issuance"],
    officialSources: [{ title: "MyScheme Kisan Credit Card page", url: "https://www.myscheme.gov.in/schemes/kcc" }],
  },
];

export const seedGovernmentSchemes = async ({ createdBy } = {}) => {
  let ownerId = createdBy;
  if (!ownerId) {
    const admin = await User.findOne({ role: ROLES.ADMIN });
    ownerId = admin?._id;
  }

  if (!ownerId) {
    ownerId = new mongoose.Types.ObjectId();
  }

  let inserted = 0;
  let matched = 0;

  await Scheme.updateMany(
    {
      $or: [
        { slug: "pm-street-vendor-atmanirbhar-nidhi" },
        { slug: /nidhi/i },
        { title: /nidhi/i },
        { title: /pm[-\s]?kisan/i },
        { slug: /pm[-\s]?kisan/i },
      ],
    },
    {
      $set: {
        isDeleted: true,
        isActive: false,
        status: "Inactive",
        approvalStatus: "rejected",
      },
    }
  );

  for (const scheme of GOVERNMENT_SCHEMES) {
    const result = await Scheme.updateOne(
      { slug: scheme.slug },
      {
        $setOnInsert: {
          ...scheme,
          status: "Active",
          isActive: true,
          approvalStatus: "approved",
          eligibility: {
            gender: "Any",
            socialCategories: ["Any"],
            occupations: [],
            states: ["Any"],
            disabilityRequired: false,
            maritalStatus: "Any",
          },
          eligibilityReview: {
            reviewStatus: "approved",
            reviewNotes: "Seeded approved government scheme record",
          },
          exclusionCriteria: [],
          sourceReferences: [],
          createdBy: ownerId,
        },
      },
      { upsert: true }
    );
    if (result.upsertedCount === 1) inserted++;
    else matched++;
  }

  return { inserted, matched, total: GOVERNMENT_SCHEMES.length };
};
