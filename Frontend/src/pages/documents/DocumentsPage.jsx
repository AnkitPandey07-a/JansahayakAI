import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  Download,
  Eye,
  FileImage,
  FileText,
  FolderOpen,
  RefreshCcw,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import aiService from "../../services/aiService";

const initialDocuments = [];

const DOCUMENTS_STORAGE_KEY = "janshayak_documents";

const categoryOptions = [
  "All Categories",
  "Identity Proof",
  "Income Proof",
  "Education",
  "Residence Proof",
  "Bank Details",
];

const uploadCategories = [
  "Identity Proof",
  "Income Proof",
  "Education",
  "Residence Proof",
  "Bank Details",
  "Caste Certificate",
  "Disability Certificate",
  "Other",
];

function getSavedDocuments() {
  try {
    const savedDocuments = localStorage.getItem(DOCUMENTS_STORAGE_KEY);

    if (!savedDocuments) {
      return initialDocuments;
    }

    const parsedDocuments = JSON.parse(savedDocuments);

    return Array.isArray(parsedDocuments)
      ? parsedDocuments
      : initialDocuments;
  } catch (error) {
    console.error("Failed to load documents:", error);
    return initialDocuments;
  }
}

function DocumentsPage() {
  const fileInputRef = useRef(null);

  const [documents, setDocuments] = useState(getSavedDocuments);

  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All Categories");
  const [statusFilter, setStatusFilter] = useState("all");

  const [selectedDocument, setSelectedDocument] = useState(null);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [documentToDelete, setDocumentToDelete] = useState(null);
  const [documentToReplace, setDocumentToReplace] = useState(null);

  useEffect(() => {
    try {
      localStorage.setItem(
        DOCUMENTS_STORAGE_KEY,
        JSON.stringify(documents),
      );
    } catch (error) {
      console.error("Failed to save documents:", error);
    }
  }, [documents]);

  const filteredDocuments = useMemo(() => {
    const normalizedSearch = searchQuery.trim().toLowerCase();

    return documents.filter((document) => {
      const matchesSearch =
        !normalizedSearch ||
        document.name.toLowerCase().includes(normalizedSearch) ||
        document.fileName.toLowerCase().includes(normalizedSearch) ||
        document.category.toLowerCase().includes(normalizedSearch);

      const matchesCategory =
        categoryFilter === "All Categories" ||
        document.category === categoryFilter;

      const matchesStatus =
        statusFilter === "all" ||
        document.statusType === statusFilter;

      return matchesSearch && matchesCategory && matchesStatus;
    });
  }, [categoryFilter, documents, searchQuery, statusFilter]);

  const verifiedCount = documents.filter(
    (document) => document.statusType === "verified",
  ).length;

  const pendingCount = documents.filter(
    (document) => document.statusType === "pending",
  ).length;

  const attentionCount = documents.filter((document) =>
    ["expiring", "rejected"].includes(document.statusType),
  ).length;

  const resetFilters = () => {
    setSearchQuery("");
    setCategoryFilter("All Categories");
    setStatusFilter("all");
  };

  const openUploadModal = () => {
    setShowUploadModal(true);
  };

  const closeUploadModal = () => {
    setShowUploadModal(false);
  };

  const handleUpload = (newDocument) => {
    setDocuments((current) => [newDocument, ...current]);
    closeUploadModal();
  };

  const handleDelete = (documentId) => {
    setDocuments((current) =>
      current.filter((document) => document.id !== documentId),
    );

    setSelectedDocument(null);
    setDocumentToDelete(null);
  };

  const handleReplace = (documentId, selectedFile) => {
    if (!isValidFile(selectedFile)) {
      return;
    }

    const fileUrl = URL.createObjectURL(selectedFile);

    setDocuments((current) =>
      current.map((document) => {
        if (document.id !== documentId) {
          return document;
        }

        return {
          ...document,
          fileName: selectedFile.name,
          fileSize: formatFileSize(selectedFile.size),
          fileType: selectedFile.type.startsWith("image/")
            ? "image"
            : "pdf",
          fileUrl,
          uploadedOn: getCurrentDate(),
          status: "Under Verification",
          statusType: "pending",
          rejectionReason: null,
        };
      }),
    );

    setSelectedDocument(null);
    setDocumentToReplace(null);
  };

  return (
    <div className="mx-auto max-w-[1500px]">
      {/* HERO SECTION */}

      <section
        className="relative overflow-hidden rounded-3xl p-6 text-white shadow-lg sm:p-8"
        style={{
          background:
            "linear-gradient(135deg, #071C40 0%, #0D2E5C 50%, #046A38 100%)",
        }}
      >
        <div
          className="absolute left-0 right-0 top-0 h-1"
          style={{
            background:
              "linear-gradient(to right, #FF671F 33.3%, white 33.3% 66.6%, #046A38 66.6%)",
          }}
        />

        <div className="grid gap-7 xl:grid-cols-[minmax(0,1fr)_340px] xl:items-center">
          <div>
            <div
              className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold"
              style={{ color: "#FFD4B8" }}
            >
              <FolderOpen className="h-4 w-4" />
              Secure document storage
            </div>

            <h1 className="mt-4 text-3xl font-bold sm:text-4xl">
              My Documents
            </h1>

            <p
              className="mt-3 max-w-3xl text-sm leading-7 sm:text-base"
              style={{ color: "#C8E6D4" }}
            >
              Upload, organize and manage documents required for government
              schemes, applications and public services.
            </p>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => openUploadModal()}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold transition hover:bg-orange-50"
                style={{ color: "#FF671F" }}
              >
                <Upload className="h-5 w-5" />
                Upload Document
              </button>

            </div>
          </div>

          <div className="rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-bold">Document Readiness</p>

                <p
                  className="mt-1 text-xs"
                  style={{ color: "#C8E6D4" }}
                >
                  Files available for applications
                </p>
              </div>

              <span className="text-3xl font-bold">
                {documents.length}
              </span>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2">
              <StatusCounter value={verifiedCount} label="Verified" />
              <StatusCounter value={pendingCount} label="Pending" />
              <StatusCounter value={attentionCount} label="Attention" />
            </div>
          </div>
        </div>
      </section>

      {/* ATTENTION */}

      {attentionCount > 0 && (
        <section className="mt-6 flex flex-col gap-4 rounded-2xl border border-amber-200 bg-amber-50 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />

            <div>
              <h2 className="text-sm font-bold text-amber-900">
                Documents need your attention
              </h2>

              <p className="mt-1 text-sm leading-6 text-amber-700">
                Some documents require review, replacement or re-uploading.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setStatusFilter("rejected")}
            className="shrink-0 rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-amber-700"
          >
            Review Documents
          </button>
        </section>
      )}

      {/* SUMMARY */}

      <section className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          title="Total Documents"
          value={documents.length}
          description="All uploaded citizen documents"
          icon={FolderOpen}
          iconClass="text-white"
          iconStyle={{ background: "#071C40" }}
          borderTopStyle={{ borderTop: "3px solid #071C40" }}
        />

        <SummaryCard
          title="Verified"
          value={verifiedCount}
          description="Ready for applications"
          icon={CheckCircle2}
          iconClass="text-white"
          iconStyle={{ background: "#046A38" }}
          borderTopStyle={{ borderTop: "3px solid #046A38" }}
        />

        <SummaryCard
          title="Under Verification"
          value={pendingCount}
          description="Currently being reviewed"
          icon={Clock3}
          iconClass="bg-amber-50 text-amber-700"
          borderTopStyle={{ borderTop: "3px solid #D4AF37" }}
        />

        <SummaryCard
          title="Needs Attention"
          value={attentionCount}
          description="Expiring or rejected documents"
          icon={AlertTriangle}
          iconClass="text-white"
          iconStyle={{ background: "#FF671F" }}
          borderTopStyle={{ borderTop: "3px solid #FF671F" }}
        />
      </section>

      {/* FILTERS */}

      <section className="mt-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="grid gap-4 xl:grid-cols-[minmax(260px,1fr)_220px_220px_auto]">
          <div
            className="flex items-center rounded-xl border border-slate-200 bg-slate-50 px-4"
            style={{
              transition: "border-color 150ms, box-shadow 150ms",
            }}
            onFocus={(e) => {
              e.currentTarget.style.borderColor = "#FF671F";
              e.currentTarget.style.boxShadow =
                "0 0 0 3px rgba(255,103,31,0.12)";
            }}
            onBlur={(e) => {
              e.currentTarget.style.borderColor = "";
              e.currentTarget.style.boxShadow = "";
            }}
          >
            <Search className="h-4 w-4 shrink-0 text-slate-400" />

            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search documents..."
              className="w-full bg-transparent px-3 py-3 text-sm text-slate-800 outline-none"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(event) => setCategoryFilter(event.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 outline-none"
            style={{ accentColor: "#FF671F" }}
          >
            {categoryOptions.map((category) => (
              <option key={category}>{category}</option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 outline-none"
            style={{ accentColor: "#FF671F" }}
          >
            <option value="all">All Statuses</option>
            <option value="verified">Verified</option>
            <option value="pending">Under Verification</option>
            <option value="expiring">Expiring Soon</option>
            <option value="rejected">Rejected</option>
          </select>

          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCcw className="h-4 w-4" />
            Reset
          </button>
        </div>
      </section>

      {/* DOCUMENT LIST */}

      <section className="mt-6">
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              Uploaded Documents
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              {filteredDocuments.length} documents found
            </p>
          </div>

          <button
            type="button"
            onClick={() => openUploadModal()}
            className="btn-saffron self-start px-5 py-3 text-sm"
          >
            <Upload className="h-4 w-4" />
            Add Document
          </button>
        </div>

        {filteredDocuments.length > 0 ? (
          <div className="grid gap-5 md:grid-cols-2 2xl:grid-cols-3">
            {filteredDocuments.map((document) => (
              <DocumentCard
                key={document.id}
                document={document}
                onView={() => setSelectedDocument(document)}
                onDelete={() => setDocumentToDelete(document)}
                onReplace={() => setDocumentToReplace(document)}
              />
            ))}
          </div>
        ) : (
          <EmptyState onReset={resetFilters} />
        )}
      </section>

      {/* INFO */}

      <section
        className="mt-6 flex items-start gap-3 rounded-2xl border p-4"
        style={{
          borderColor: "#A8D5B8",
          background: "#E8F5EE",
        }}
      >
        <ShieldCheck
          className="mt-0.5 h-5 w-5 shrink-0"
          style={{ color: "#046A38" }}
        />

        <p
          className="text-sm leading-6"
          style={{ color: "#03502A" }}
        >
          This is currently frontend functionality. Backend integration will
          provide secure cloud storage, encryption and official verification.
        </p>
      </section>

      {/* MODALS */}

      {selectedDocument && (
        <DocumentDetailsModal
          document={selectedDocument}
          onClose={() => setSelectedDocument(null)}
          onDelete={() => setDocumentToDelete(selectedDocument)}
          onReplace={() => {
            setDocumentToReplace(selectedDocument);
            setSelectedDocument(null);
          }}
        />
      )}

      {showUploadModal && (
        <UploadDocumentModal
          fileInputRef={fileInputRef}
          onClose={closeUploadModal}
          onUpload={handleUpload}
        />
      )}

      {documentToReplace && (
        <ReplaceDocumentModal
          document={documentToReplace}
          onClose={() => setDocumentToReplace(null)}
          onReplace={(file) =>
            handleReplace(documentToReplace.id, file)
          }
        />
      )}

      {documentToDelete && (
        <DeleteConfirmationModal
          document={documentToDelete}
          onCancel={() => setDocumentToDelete(null)}
          onConfirm={() => handleDelete(documentToDelete.id)}
        />
      )}
    </div>
  );
}

function DocumentCard({
  document,
  onView,
  onDelete,
  onReplace,
}) {
  const statusStyles = {
    verified: {
      badgeClass: "font-bold",
      badgeStyle: {
        background: "#E8F5EE",
        color: "#046A38",
      },
      borderStyle: {
        borderColor: "#A8D5B8",
      },
      icon: CheckCircle2,
      topBorderStyle: {
        borderTop: "3px solid #046A38",
      },
    },

    pending: {
      badgeClass: "bg-amber-50 text-amber-700 font-bold",
      badgeStyle: {},
      borderStyle: {
        borderColor: "#FCD34D",
      },
      icon: Clock3,
      topBorderStyle: {
        borderTop: "3px solid #D4AF37",
      },
    },

    expiring: {
      badgeClass: "font-bold",
      badgeStyle: {
        background: "#FFF3ED",
        color: "#FF671F",
      },
      borderStyle: {
        borderColor: "#FFCBA4",
      },
      icon: AlertTriangle,
      topBorderStyle: {
        borderTop: "3px solid #FF671F",
      },
    },

    rejected: {
      badgeClass: "bg-red-50 text-red-700 font-bold",
      badgeStyle: {},
      borderStyle: {
        borderColor: "#FCA5A5",
      },
      icon: AlertTriangle,
      topBorderStyle: {
        borderTop: "3px solid #DC2626",
      },
    },
  };

  const status =
    statusStyles[document.statusType] ||
    statusStyles.pending;

  const StatusIcon = status.icon;

  const FileIcon =
    document.fileType === "image"
      ? FileImage
      : FileText;

  return (
    <article
      className="rounded-3xl border bg-white p-5 shadow-sm transition hover:shadow-md"
      style={{
        ...status.borderStyle,
        ...status.topBorderStyle,
      }}
    >
      <div className="flex items-start justify-between gap-4">
        <div
          className="flex h-12 w-12 items-center justify-center rounded-xl text-white"
          style={{ background: "#071C40" }}
        >
          <FileIcon className="h-6 w-6" />
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] ${status.badgeClass}`}
          style={status.badgeStyle}
        >
          <StatusIcon className="h-3.5 w-3.5" />
          {document.status}
        </span>
      </div>

      <h2 className="mt-4 text-lg font-bold text-slate-900">
        {document.name}
      </h2>

      <p className="mt-1 truncate text-xs text-slate-500">
        {document.fileName}
      </p>

      <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
        <DetailBox
          label="Category"
          value={document.category}
        />

        <DetailBox
          label="File Size"
          value={document.fileSize}
        />
      </div>

      <div className="mt-5 flex gap-2">
        <button
          type="button"
          onClick={onView}
          className="btn-saffron flex-1 py-2.5 text-sm"
        >
          <Eye className="h-4 w-4" />
          View
        </button>

        {(document.statusType === "rejected" ||
          document.statusType === "expiring") && (
          <button
            type="button"
            onClick={onReplace}
            className="flex h-11 w-11 items-center justify-center rounded-xl border"
            style={{
              borderColor: "#A8D5B8",
              color: "#046A38",
            }}
            onMouseEnter={(e) =>
              (e.currentTarget.style.background =
                "#E8F5EE")
            }
            onMouseLeave={(e) =>
              (e.currentTarget.style.background = "")
            }
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        )}

        <button
          type="button"
          onClick={onDelete}
          className="flex h-11 w-11 items-center justify-center rounded-xl border border-red-200 text-red-600 hover:bg-red-50"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </article>
  );
}

function UploadDocumentModal({
  fileInputRef,
  onClose,
  onUpload,
}) {
  const [documentName, setDocumentName] = useState("");

  const [category, setCategory] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [fileError, setFileError] = useState("");

  const handleFileChange = (event) => {
    const file = event.target.files?.[0] || null;

    setFileError("");

    if (!file) {
      setSelectedFile(null);
      return;
    }

    if (!isValidFile(file)) {
      setSelectedFile(null);
      setFileError(
        "Only PDF, JPG, JPEG and PNG files up to 5 MB are allowed.",
      );
      return;
    }

    setSelectedFile(file);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (
      !documentName.trim() ||
      !category ||
      !selectedFile
    ) {
      return;
    }

    if (!isValidFile(selectedFile)) {
      setFileError(
        "Only PDF, JPG, JPEG and PNG files up to 5 MB are allowed.",
      );
      return;
    }

    const fileUrl =
      URL.createObjectURL(selectedFile);

    const formDataPayload = new FormData();
    formDataPayload.append("document", selectedFile);
    formDataPayload.append("title", documentName.trim());
    formDataPayload.append("documentType", category);

    try {
      await aiService.uploadDocument(formDataPayload);
    } catch (err) {
      console.warn("Backend document upload service call fallback:", err?.message);
    }

    const newDocument = {
      id: Date.now(),
      name: documentName.trim(),
      fileName: selectedFile.name,
      category,
      uploadedOn: getCurrentDate(),
      fileSize: formatFileSize(selectedFile.size),
      status: "Under Verification",
      statusType: "pending",
      expiryDate: expiryDate || "No Expiry",
      fileType: selectedFile.type.startsWith(
        "image/",
      )
        ? "image"
        : "pdf",
      fileUrl,
    };

    onUpload(newDocument);
  };

  return (
    <ModalWrapper>
      <form
        onSubmit={handleSubmit}
        className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white shadow-2xl"
      >
        <ModalHeader
          title="Upload Document"
          description="Add a document for scheme applications and verification."
          onClose={onClose}
        />

        <div className="p-5 sm:p-7">
          <div
            role="button"
            tabIndex={0}
            onClick={() =>
              fileInputRef.current?.click()
            }
            className="cursor-pointer rounded-2xl border-2 border-dashed px-6 py-10 text-center"
            style={{
              borderColor: "#FFCBA4",
              background: "#FFF3ED",
            }}
          >
            <Upload
              className="mx-auto h-10 w-10"
              style={{ color: "#FF671F" }}
            />

            <h3
              className="mt-4 text-sm font-bold"
              style={{ color: "#071C40" }}
            >
              Select a document
            </h3>

            <p className="mt-1 text-xs text-slate-500">
              PDF, JPG, JPEG or PNG • Maximum 5 MB
            </p>

            {selectedFile && (
              <p className="mt-3 text-sm font-bold text-emerald-700">
                {selectedFile.name}
              </p>
            )}

            {fileError && (
              <p className="mt-3 text-xs font-semibold text-red-600">
                {fileError}
              </p>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>

          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <InputField
              label="Document Name"
              value={documentName}
              onChange={setDocumentName}
              placeholder="Example: Income Certificate"
              full
            />

            <SelectField
              label="Category"
              value={category}
              onChange={setCategory}
              options={uploadCategories}
            />

            <InputField
              label="Expiry Date"
              type="date"
              value={expiryDate}
              onChange={setExpiryDate}
            />
          </div>

          <div className="mt-7 flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-bold"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={
                !documentName ||
                !category ||
                !selectedFile ||
                Boolean(fileError)
              }
              className="btn-saffron px-5 py-3 text-sm disabled:cursor-not-allowed disabled:opacity-40"
            >
              Upload Document
            </button>
          </div>
        </div>
      </form>
    </ModalWrapper>
  );
}

function ReplaceDocumentModal({
  document,
  onClose,
  onReplace,
}) {
  const inputRef = useRef(null);

  const [selectedFile, setSelectedFile] = useState(null);
  const [fileError, setFileError] = useState("");

  const handleFileChange = (event) => {
    const file = event.target.files?.[0] || null;

    setFileError("");

    if (!file) {
      setSelectedFile(null);
      return;
    }

    if (!isValidFile(file)) {
      setSelectedFile(null);
      setFileError(
        "Only PDF, JPG, JPEG and PNG files up to 5 MB are allowed.",
      );
      return;
    }

    setSelectedFile(file);
  };

  return (
    <ModalWrapper>
      <div className="relative w-full max-w-xl rounded-3xl bg-white shadow-2xl">
        <ModalHeader
          title="Replace Document"
          description={`Upload a new version of ${document.name}`}
          onClose={onClose}
        />

        <div className="p-6">
          <div
            onClick={() => inputRef.current?.click()}
            className="cursor-pointer rounded-2xl border-2 border-dashed p-10 text-center"
            style={{
              borderColor: "#A8D5B8",
              background: "#E8F5EE",
            }}
          >
            <RefreshCw
              className="mx-auto h-10 w-10"
              style={{ color: "#046A38" }}
            />

            <p
              className="mt-4 text-sm font-bold"
              style={{ color: "#071C40" }}
            >
              Choose replacement file
            </p>

            <p className="mt-1 text-xs text-slate-500">
              PDF, JPG, JPEG or PNG • Maximum 5 MB
            </p>

            {selectedFile && (
              <p className="mt-3 text-sm font-semibold text-emerald-700">
                {selectedFile.name}
              </p>
            )}

            {fileError && (
              <p className="mt-3 text-xs font-semibold text-red-600">
                {fileError}
              </p>
            )}

            <input
              ref={inputRef}
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>

          <div className="mt-6 flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-bold"
            >
              Cancel
            </button>

            <button
              type="button"
              disabled={!selectedFile || Boolean(fileError)}
              onClick={() =>
                selectedFile && onReplace(selectedFile)
              }
              className="btn-green px-5 py-3 text-sm disabled:cursor-not-allowed disabled:opacity-40"
            >
              Replace Document
            </button>
          </div>
        </div>
      </div>
    </ModalWrapper>
  );
}

function DocumentDetailsModal({
  document,
  onClose,
  onDelete,
  onReplace,
}) {
  const FileIcon =
    document.fileType === "image"
      ? FileImage
      : FileText;

  return (
    <ModalWrapper>
      <section className="relative max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-3xl bg-white shadow-2xl">
        <ModalHeader
          title={document.name}
          description={document.fileName}
          onClose={onClose}
        />

        <div className="p-5 sm:p-7">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
            {document.fileUrl &&
            document.fileType === "image" ? (
              <img
                src={document.fileUrl}
                alt={document.name}
                className="max-h-[450px] w-full object-contain"
              />
            ) : document.fileUrl &&
              document.fileType === "pdf" ? (
              <iframe
                src={document.fileUrl}
                title={document.name}
                className="h-[450px] w-full"
              />
            ) : (
              <div className="flex min-h-64 items-center justify-center text-center">
                <div>
                  <FileIcon className="mx-auto h-14 w-14 text-slate-300" />

                  <p className="mt-3 text-sm font-bold text-slate-700">
                    Preview unavailable
                  </p>

                  <p className="mt-1 text-xs text-slate-500">
                    Demo documents do not contain uploaded files.
                  </p>
                </div>
              </div>
            )}
          </div>

          {document.fileUrl && (
            <a
              href={document.fileUrl}
              download={document.fileName}
              className="mt-4 inline-flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-bold"
              style={{
                borderColor: "#A8D5B8",
                color: "#046A38",
              }}
            >
              <Download className="h-4 w-4" />
              Download Document
            </a>
          )}

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <DetailBox
              label="Category"
              value={document.category}
            />

            <DetailBox
              label="Status"
              value={document.status}
            />

            <DetailBox
              label="Uploaded On"
              value={document.uploadedOn}
            />

            <DetailBox
              label="Expiry Date"
              value={document.expiryDate}
            />
          </div>

          {document.rejectionReason && (
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-red-500">
                Rejection Reason
              </p>

              <p className="mt-1 text-sm font-semibold text-red-800">
                {document.rejectionReason}
              </p>
            </div>
          )}

          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onDelete}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 px-5 py-3 text-sm font-bold text-red-600 hover:bg-red-50"
            >
              <Trash2 className="h-4 w-4" />
              Delete
            </button>

            <button
              type="button"
              onClick={onReplace}
              className="btn-green px-5 py-3 text-sm"
            >
              <RefreshCw className="h-4 w-4" />
              Replace
            </button>

            <button
              type="button"
              onClick={onClose}
              className="btn-saffron px-5 py-3 text-sm"
            >
              Close
            </button>
          </div>
        </div>
      </section>
    </ModalWrapper>
  );
}

function DeleteConfirmationModal({
  document,
  onCancel,
  onConfirm,
}) {
  return (
    <ModalWrapper>
      <div className="relative w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
          <Trash2 className="h-6 w-6" />
        </div>

        <h2 className="mt-5 text-xl font-bold text-slate-900">
          Delete Document?
        </h2>

        <p className="mt-2 text-sm leading-6 text-slate-500">
          Are you sure you want to delete{" "}
          <strong>{document.name}</strong>? This action cannot
          be undone.
        </p>

        <div className="mt-7 flex justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-bold text-slate-700"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={onConfirm}
            className="rounded-xl bg-red-600 px-5 py-3 text-sm font-bold text-white hover:bg-red-700"
          >
            Delete Document
          </button>
        </div>
      </div>
    </ModalWrapper>
  );
}

function ModalWrapper({ children }) {
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" />

      <div className="relative w-full">{children}</div>
    </div>
  );
}

function ModalHeader({
  title,
  description,
  onClose,
}) {
  return (
    <header className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-5 sm:px-7">
      <div>
        <h2 className="text-xl font-bold text-slate-900">
          {title}
        </h2>

        {description && (
          <p className="mt-1 text-sm text-slate-500">
            {description}
          </p>
        )}
      </div>

      <button
        type="button"
        onClick={onClose}
        className="rounded-xl border border-slate-200 p-2 text-slate-500 hover:bg-slate-100"
      >
        <X className="h-5 w-5" />
      </button>
    </header>
  );
}

function SummaryCard({
  title,
  value,
  description,
  icon: Icon,
  iconClass,
  iconStyle,
  borderTopStyle,
}) {
  return (
    <article
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
      style={borderTopStyle}
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-slate-500">
            {title}
          </p>

          <p className="mt-2 text-3xl font-bold text-slate-900">
            {value}
          </p>
        </div>

        <div
          className={`flex h-11 w-11 items-center justify-center rounded-xl ${iconClass}`}
          style={iconStyle}
        >
          <Icon className="h-5 w-5" />
        </div>
      </div>

      <p className="mt-3 text-xs leading-5 text-slate-500">
        {description}
      </p>
    </article>
  );
}

function StatusCounter({ value, label }) {
  return (
    <div className="rounded-xl bg-white/10 p-3 text-center">
      <p className="text-lg font-bold">{value}</p>

      <p className="mt-1 text-[10px] opacity-75">
        {label}
      </p>
    </div>
  );
}

function DetailBox({ label, value }) {
  return (
    <div className="rounded-xl bg-slate-50 p-3">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
        {label}
      </p>

      <p className="mt-1 text-sm font-bold text-slate-700">
        {value}
      </p>
    </div>
  );
}

function InputField({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  full,
}) {
  return (
    <label className={`block ${full ? "sm:col-span-2" : ""}`}>
      <span className="mb-2 block text-sm font-bold text-slate-700">
        {label}
      </span>

      <input
        type={type}
        value={value}
        onChange={(event) =>
          onChange(event.target.value)
        }
        placeholder={placeholder}
        className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none"
        onFocus={(e) => {
          e.target.style.borderColor = "#FF671F";
          e.target.style.boxShadow =
            "0 0 0 3px rgba(255,103,31,0.12)";
        }}
        onBlur={(e) => {
          e.target.style.borderColor = "";
          e.target.style.boxShadow = "";
        }}
      />
    </label>
  );
}

function SelectField({
  label,
  value,
  onChange,
  options,
}) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-bold text-slate-700">
        {label}
      </span>

      <select
        value={value}
        onChange={(event) =>
          onChange(event.target.value)
        }
        className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none"
        onFocus={(e) => {
          e.target.style.borderColor = "#FF671F";
          e.target.style.boxShadow =
            "0 0 0 3px rgba(255,103,31,0.12)";
        }}
        onBlur={(e) => {
          e.target.style.borderColor = "";
          e.target.style.boxShadow = "";
        }}
      >
        <option value="">Select category</option>

        {options.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
    </label>
  );
}

function EmptyState({ onReset }) {
  return (
    <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
      <FolderOpen className="mx-auto h-12 w-12 text-slate-300" />

      <h2 className="mt-4 text-xl font-bold text-slate-900">
        No documents found
      </h2>

      <p className="mt-2 text-sm text-slate-500">
        No document matches your selected filters.
      </p>

      <button
        type="button"
        onClick={onReset}
        className="btn-saffron mt-5 px-5 py-3 text-sm"
      >
        Reset Filters
      </button>
    </div>
  );
}

function isValidFile(file) {
  if (!file) {
    return false;
  }

  const allowedTypes = [
    "application/pdf",
    "image/jpeg",
    "image/png",
  ];

  const maxSize = 5 * 1024 * 1024;

  return (
    allowedTypes.includes(file.type) &&
    file.size <= maxSize
  );
}

function getCurrentDate() {
  return new Date().toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function formatFileSize(bytes) {
  if (!bytes) {
    return "0 KB";
  }

  if (bytes < 1024 * 1024) {
    return `${Math.round(bytes / 1024)} KB`;
  }

  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

export default DocumentsPage;