import React, { useState, useRef } from "react";
import * as XLSX from "xlsx";
import {
  FaCloudUploadAlt,
  FaFileCsv,
  FaFileExcel,
  FaPaste,
  FaDownload,
  FaTimes,
  FaTrash,
  FaCheck,
  FaSpinner,
  FaUsers,
  FaCamera,
} from "react-icons/fa";
import Swal from "sweetalert2";
import axiosInstance from "../../../../services/api/axiosInstance";
import "./BulkImportModal.css";

const BulkImportModal = ({
  isOpen,
  onClose,
  onSuccess,
  availableGroups = [],
  userId,
}) => {
  const [activeTab, setActiveTab] = useState("file"); // 'file' | 'paste' | 'photo'
  const [dragOver, setDragOver] = useState(false);
  const [fileName, setFileName] = useState("");
  const [rawPastedText, setRawPastedText] = useState("");
  const [parsedGuests, setParsedGuests] = useState([]);
  const [selectedGlobalGroup, setSelectedGlobalGroup] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  // Rows the file had that this screen could not use. Counted rather than
  // dropped in silence: a sheet a relative typed has blank lines and subtotal
  // rows in it, and a couple who sees "48 guests ready" from a 50-row file
  // deserves to know about the other two before they import, not at the
  // wedding.
  const [droppedRows, setDroppedRows] = useState(0);
  const fileInputRef = useRef(null);
  // The photo tab. Separate from fileName so switching tabs does not show a
  // spreadsheet's name over the photo preview, or the other way round.
  const [photoName, setPhotoName] = useState("");
  const [photoPreview, setPhotoPreview] = useState("");
  const [isReadingPhoto, setIsReadingPhoto] = useState(false);
  const photoInputRef = useRef(null);

  if (!isOpen) return null;

  // Helper to normalize column names from Excel/CSV
  const normalizeKey = (key) => {
    return String(key || "")
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]/g, "");
  };

  // Names any column holding the guest's name might be given. The same list
  // the row reader below uses, kept here because finding the header row means
  // asking "is there a name column in this row" before any row is read.
  const NAME_KEYS = ["name", "guestname", "fullname", "firstname", "guest", "attendee"];

  // Mirrors of the server's own value lists (src/services/guestImport.js).
  // Anything stricter than vegetarian maps to Veg: a vegan served from the
  // veg counter can leave what they do not eat, a vegan sent to "All" can be
  // handed paneer cooked in cream.
  const GUEST_TYPES = {
    adult: "Adult", adults: "Adult", a: "Adult", grownup: "Adult",
    child: "Child", children: "Child", kid: "Child", kids: "Child", c: "Child", infant: "Child",
  };
  const GUEST_MENUS = {
    veg: "Veg", vegetarian: "Veg", v: "Veg", pureveg: "Veg", jain: "Veg",
    vegan: "Veg", pure: "Veg", satvik: "Veg", sattvik: "Veg",
    eggetarian: "Veg", egg: "Veg", eggitarian: "Veg",
    nonveg: "NonVeg", nonvegetarian: "NonVeg", nv: "NonVeg", n: "NonVeg", non: "NonVeg",
    chicken: "NonVeg", meat: "NonVeg",
    all: "All", both: "All", any: "All", either: "All", nopreference: "All",
  };
  const GUEST_STATUSES = {
    attending: "Attending", yes: "Attending", y: "Attending", confirmed: "Attending", coming: "Attending",
    notattending: "Not Attending", no: "Not Attending", n: "Not Attending",
    declined: "Not Attending", notcoming: "Not Attending",
    pending: "Pending", maybe: "Pending", invited: "Pending", awaiting: "Pending",
  };

  /**
   * Turn a worksheet into row objects, starting at the row that holds the
   * headers.
   *
   * sheet_to_json assumes the headers are row 1. A guest list rarely opens
   * that way - it starts with "Our Wedding Guest List" and a blank line, and
   * every column then came through named __EMPTY, so the file was rejected
   * with "could not detect any guest names" on a sheet that plainly had them.
   *
   * Looks for the first row in the first ten that names a column we know, and
   * reads from there. Anything above it is a title and is ignored.
   */
  const rowsFromSheet = (worksheet) => {
    const grid = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: "" });
    if (!grid.length) return [];

    const limit = Math.min(grid.length, 10);
    let headerAt = -1;
    for (let r = 0; r < limit; r++) {
      const cells = (grid[r] || []).map((c) => normalizeKey(c));
      if (cells.some((c) => NAME_KEYS.includes(c))) {
        headerAt = r;
        break;
      }
    }
    // No column we recognise. Fall back to row 1 so the error the caller
    // shows is still about the headers, not about an empty file.
    if (headerAt === -1) headerAt = 0;

    const headers = (grid[headerAt] || []).map((c) => String(c ?? "").trim());
    return grid.slice(headerAt + 1).map((row) => {
      const obj = {};
      headers.forEach((h, i) => {
        if (h) obj[h] = row?.[i] ?? "";
      });
      return obj;
    });
  };

  // Convert raw row objects into normalized guest objects
  const processRawData = (rows) => {
    setErrorMsg("");
    setDroppedRows(0);
    if (!Array.isArray(rows) || rows.length === 0) {
      setErrorMsg("No data found in the selected file or text.");
      setParsedGuests([]);
      return;
    }

    const processed = [];
    let dropped = 0;

    rows.forEach((row, index) => {
      // Find matching keys
      const rowKeys = Object.keys(row);
      const getVal = (possibleKeys) => {
        for (const pk of possibleKeys) {
          const matchKey = rowKeys.find(
            (k) => normalizeKey(k) === normalizeKey(pk)
          );
          if (matchKey && row[matchKey] !== undefined && row[matchKey] !== null) {
            const val = String(row[matchKey]).trim();
            if (val) return val;
          }
        }
        return "";
      };

      const name = getVal(NAME_KEYS);
      if (!name) {
        dropped += 1;
        return;
      }

      const email = getVal(["email", "emailaddress", "mail", "gmail", "e-mail"]);
      const phone_number = getVal(["phone", "phonenumber", "mobile", "mobilenumber", "contact", "cell"]);
      const city = getVal(["city", "location", "town", "place", "native", "nativeplace"]);
      const groupName = getVal(["group", "groupname", "category", "relation", "relationgroup"]) || city;
      const rawType = getVal(["type", "guesttype", "categorytype"]);
      const rawMenu = getVal(["menu", "food", "diet", "dietary", "menupreference"]);
      const rawCompanions = getVal(["companions", "plusones", "extra", "additionalguests", "count"]);
      const seat_number = getVal(["seat", "seatnumber", "table", "tablenumber", "seat_number"]);
      const rawStatus = getVal(["status", "rsvp", "attendance"]);

      // Type, menu and status, mapped exactly as the server maps them.
      //
      // These three used to be guessed differently here and there, so the
      // preview showed one thing and the saved guest was another: "Jain"
      // became Veg, a blank menu became Veg here and All on the server, a
      // bare "no" stayed Pending here and became Not Attending there, and
      // "kid" stayed Adult. The couple was checking a table that did not
      // describe what they were about to store, which is the one job the
      // preview has. The three maps above mirror the server's own lists.
      const type = GUEST_TYPES[normalizeKey(rawType)] || "Adult";
      const menu = GUEST_MENUS[normalizeKey(rawMenu)] || "All";
      const status = GUEST_STATUSES[normalizeKey(rawStatus)] || "Pending";

      // Resolve Group ID if group name exists
      let groupId = null;
      let matchedGroupName = groupName || city || "";
      if (groupName && availableGroups.length > 0) {
        const matched = availableGroups.find(
          (g) => g.name?.toLowerCase().trim() === groupName.toLowerCase().trim()
        );
        if (matched) {
          groupId = matched.id;
          matchedGroupName = matched.name;
        }
      }

      processed.push({
        _tempId: `guest_${index}_${Date.now()}`,
        name,
        email: email || "",
        phone_number: phone_number || "",
        city: city || groupName || "",
        groupId,
        groupName: matchedGroupName,
        type,
        menu,
        companions: parseInt(rawCompanions, 10) || 0,
        seat_number: seat_number || "",
        status,
      });
    });

    if (processed.length === 0) {
      setErrorMsg("Could not detect any valid guest names in the uploaded data. Please ensure the file has a 'Name' column.");
      setParsedGuests([]);
    } else {
      setParsedGuests(processed);
      setDroppedRows(dropped);
    }
  };

  // Handle File Parsing (Excel / CSV)
  const handleFile = (file) => {
    if (!file) return;
    setFileName(file.name);
    setErrorMsg("");

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target.result);
        const workbook = XLSX.read(data, { type: "array" });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        processRawData(rowsFromSheet(worksheet));
      } catch (err) {
        console.error("Error reading file:", err);
        setErrorMsg("Failed to read file. Please ensure it is a valid .xlsx, .xls, or .csv file.");
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  // Handle Pasted Text Parsing
  const handleParsePastedText = () => {
    if (!rawPastedText.trim()) {
      setErrorMsg("Please paste some text or tabular rows to import.");
      return;
    }

    try {
      // Use XLSX to read CSV / TSV text
      const workbook = XLSX.read(rawPastedText, { type: "string" });
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];
      processRawData(rowsFromSheet(worksheet));
    } catch (err) {
      console.error("Error parsing text:", err);
      // Fallback simple line-by-line split
      const lines = rawPastedText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);

      if (lines.length === 0) {
        setErrorMsg("No text found to parse.");
        return;
      }

      const rows = lines.map((line) => {
        const parts = line.split(/[,\t|]/).map((p) => p.trim());
        return {
          name: parts[0] || "",
          email: parts[1] || "",
          phone: parts[2] || "",
          group: parts[3] || "",
          type: parts[4] || "Adult",
          menu: parts[5] || "Veg",
          companions: parts[6] || 0,
        };
      });

      processRawData(rows);
    }
  };

  /**
   * Send a photographed list to the server to be read.
   *
   * The reading happens there, not here: it needs the AI key, and the rows
   * come back cleaned by the same code that cleans an uploaded spreadsheet.
   * Nothing is saved by that call - the names land in the preview below and
   * the couple presses Import like any other route into this modal.
   */
  const handlePhoto = async (file) => {
    if (!file) return;
    setErrorMsg("");
    setParsedGuests([]);
    setDroppedRows(0);
    setPhotoName(file.name);

    // Shown beside the names so the couple can check a name against the page
    // instead of remembering what they photographed.
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    setPhotoPreview(URL.createObjectURL(file));

    const body = new FormData();
    body.append("photo", file);

    setIsReadingPhoto(true);
    try {
      const { data } = await axiosInstance.post("/guestlist/import/photo", body, {
        // The instance defaults to application/json, which would send the
        // photo as a JSON string and reach multer as nothing at all.
        headers: { "Content-Type": "multipart/form-data" },
        // Reading a full page takes a few seconds and the server waits up to
        // sixty. The default thirty would have the browser give up first and
        // report a timeout for a read that was about to succeed.
        timeout: 90000,
      });
      if (!data?.guests?.length) {
        setErrorMsg(data?.message || "No names could be read from that photo.");
        return;
      }
      // Through the same normaliser the other two tabs use, so a group name
      // on the page is matched to a real group exactly as it would be from a
      // spreadsheet.
      processRawData(data.guests);
    } catch (err) {
      setErrorMsg(
        err.response?.data?.message ||
          "Could not read that photo. A straight-on picture of the page, in good light, usually works."
      );
    } finally {
      setIsReadingPhoto(false);
    }
  };

  // Download Sample CSV Template
  const downloadSampleTemplate = () => {
    const csvContent =
      "Name,City,Email,Phone,Type,Menu,Companions,Seat Number,Status\n" +
      "Rahul Sharma,Nashik,rahul.sharma@example.com,+919876543210,Adult,Veg,1,Table-1,Attending\n" +
      "Pooja Patel,Pune,pooja.patel@example.com,+919876543211,Adult,NonVeg,0,Table-2,Pending\n" +
      "Aarav Verma,Mumbai,aarav.verma@example.com,+919876543212,Child,Veg,0,Table-1,Attending\n";

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", "happywedz_guest_template.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Remove individual row from preview
  const removeRow = (tempId) => {
    setParsedGuests((prev) => prev.filter((g) => g._tempId !== tempId));
  };

  // Submit bulk guests to API
  const handleSubmitBulk = async () => {
    if (parsedGuests.length === 0) {
      Swal.fire({
        icon: "warning",
        text: "Please upload or paste guests data first.",
        confirmButtonColor: "#ed1173",
      });
      return;
    }

    if (!userId) {
      Swal.fire({
        icon: "error",
        text: "User session not found. Please log in again.",
        confirmButtonColor: "#ed1173",
      });
      return;
    }

    setIsSubmitting(true);

    const userIdToSend = isNaN(userId) ? userId : parseInt(userId, 10);

    try {
      // 1. Build a map of existing groups (name -> id)
      const groupMap = new Map();
      availableGroups.forEach((ag) => {
        if (ag.name && ag.id) {
          groupMap.set(String(ag.name).toLowerCase().trim(), ag.id);
        }
      });

      // 2. Identify distinct cities/groups from the parsed rows that don't exist yet
      const missingGroupNames = new Set();
      parsedGuests.forEach((g) => {
        const rawGroup = selectedGlobalGroup ? "" : (g.city || g.groupName || "").trim();
        if (rawGroup && !groupMap.has(rawGroup.toLowerCase())) {
          missingGroupNames.add(rawGroup);
        }
      });

      // 3. Auto-create any missing groups on the backend
      for (const newGrpName of missingGroupNames) {
        try {
          const createRes = await axiosInstance.post(
            "/groups/add",
            { name: newGrpName }
          );
          if (createRes.data?.success && createRes.data?.group?.id) {
            groupMap.set(newGrpName.toLowerCase(), createRes.data.group.id);
          }
        } catch (grpErr) {
          console.warn(`Could not create group "${newGrpName}":`, grpErr);
        }
      }

      // 4. Construct guest payloads with valid groupIds
      const payloadGuests = parsedGuests.map((g) => {
        let finalCityOrGroup = (g.city || g.groupName || "").trim();
        let finalGroupId = g.groupId;

        if (selectedGlobalGroup) {
          finalGroupId = isNaN(selectedGlobalGroup)
            ? selectedGlobalGroup
            : parseInt(selectedGlobalGroup, 10);
          const found = availableGroups.find((gr) => String(gr.id) === String(selectedGlobalGroup));
          if (found?.name) finalCityOrGroup = found.name;
        } else if (finalCityOrGroup) {
          finalGroupId = groupMap.get(finalCityOrGroup.toLowerCase()) || finalGroupId || null;
        }

        return {
          name: g.name.trim(),
          email: g.email ? g.email.trim() : null,
          phone_number: g.phone_number ? g.phone_number.trim() : null,
          city: finalCityOrGroup || null,
          group: finalCityOrGroup || null,
          groupId: finalGroupId,
          type: g.type || "Adult",
          menu: g.menu || "Veg",
          companions: parseInt(g.companions, 10) || 0,
          seat_number: g.seat_number ? String(g.seat_number).trim() : null,
          status: g.status || "Pending",
        };
      });
      // The whole list in one request. This endpoint used to be missing, so
      // every import fell into the catch below and sent one request per
      // guest - 201 of them for a 200-name list. It worked, slowly, which is
      // why nobody reported it.
      let successCount = 0;
      let skippedCount = 0;
      try {
        const bulkRes = await axiosInstance.post(
          "/guestlist/bulk",
          {
            userId: userIdToSend,
            guests: payloadGuests,
          }
        );

        if (bulkRes.data?.success) {
          successCount = bulkRes.data.count || payloadGuests.length;
          skippedCount = bulkRes.data.skipped || 0;
        }
      } catch (bulkErr) {
        // A 4xx is the server's considered answer - the list was empty, or
        // too long, or no row had a name. Retrying the same rows one at a
        // time would fail the same way, 200 times over, and then report
        // "Import Failed" anyway. Only retry when the request itself did not
        // get through: no response at all, or the server broke.
        const status = bulkErr.response?.status;
        const worthRetrying = !status || status >= 500;
        if (!worthRetrying) throw bulkErr;

        console.warn("Bulk import did not get through, adding guests one by one...", bulkErr);
        const results = await Promise.allSettled(
          payloadGuests.map((guestPayload) =>
            axiosInstance.post("/guestlist", {
              ...guestPayload,
              userId: userIdToSend,
            })
          )
        );

        successCount = results.filter((r) => r.status === "fulfilled").length;
      }

      setIsSubmitting(false);

      if (successCount > 0) {
        Swal.fire({
          icon: "success",
          title: "Import Successful!",
          // Say what was left out. Importing 198 of 200 and reporting only
          // the 198 leaves the couple to notice the two missing names at the
          // wedding.
          text:
            `Successfully imported ${successCount} guest${successCount > 1 ? "s" : ""} to your wedding guest list.` +
            (skippedCount > 0 ? ` ${skippedCount} row${skippedCount > 1 ? "s were" : " was"} skipped - no name.` : ""),
          confirmButtonColor: "#ed1173",
        });

        if (onSuccess) onSuccess();
        handleClose();
      } else {
        Swal.fire({
          icon: "error",
          title: "Import Failed",
          text: "Failed to import guests. Please check your data and try again.",
          confirmButtonColor: "#ed1173",
        });
      }
    } catch (err) {
      console.error("Bulk Import Error:", err);
      setIsSubmitting(false);
      Swal.fire({
        icon: "error",
        title: "Import Error",
        text: err.response?.data?.message || err.message || "An error occurred during import.",
        confirmButtonColor: "#ed1173",
      });
    }
  };

  const handleClose = () => {
    setParsedGuests([]);
    setDroppedRows(0);
    setFileName("");
    // Released rather than left behind: an object URL holds the whole image
    // in memory for as long as the page is open.
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    setPhotoPreview("");
    setPhotoName("");
    setRawPastedText("");
    setErrorMsg("");
    setSelectedGlobalGroup("");
    onClose();
  };

  return (
    <div className="hw-bulk-overlay" onClick={handleClose}>
      <div className="hw-bulk-modal" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="hw-bulk-header">
          <div className="hw-bulk-header-left">
            <div className="hw-bulk-header-icon">
              <FaUsers />
            </div>
            <div>
              <h3 className="hw-bulk-title">Bulk Import Guests</h3>
              <p className="hw-bulk-subtitle">
                Add multiple guests at once using an Excel/CSV file or text
              </p>
            </div>
          </div>
          <button className="hw-bulk-close" onClick={handleClose} aria-label="Close">
            <FaTimes />
          </button>
        </div>

        {/* Body */}
        <div className="hw-bulk-body">
          {/* Action Bar: Tabs & Download Sample */}
          <div className="hw-bulk-actions-bar">
            <div className="hw-bulk-tabs">
              <button
                type="button"
                className={`hw-bulk-tab ${activeTab === "file" ? "active" : ""}`}
                onClick={() => setActiveTab("file")}
              >
                <FaFileExcel /> Upload Excel / CSV
              </button>
              <button
                type="button"
                className={`hw-bulk-tab ${activeTab === "paste" ? "active" : ""}`}
                onClick={() => setActiveTab("paste")}
              >
                <FaPaste /> Copy-Paste Data
              </button>
              <button
                type="button"
                className={`hw-bulk-tab ${activeTab === "photo" ? "active" : ""}`}
                onClick={() => setActiveTab("photo")}
              >
                <FaCamera /> Photo of a List
              </button>
            </div>

            <button
              type="button"
              className="hw-bulk-template-btn"
              onClick={downloadSampleTemplate}
              title="Download a ready-to-fill CSV template"
            >
              <FaDownload /> Download Sample CSV
            </button>
          </div>

          {/* Tab 1: Upload File */}
          {activeTab === "file" && (
            <div>
              <div
                className={`hw-bulk-dropzone ${dragOver ? "dragover" : ""}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
              >
                <FaCloudUploadAlt className="hw-bulk-drop-icon" />
                <div className="hw-bulk-drop-title">
                  {fileName ? `Selected: ${fileName}` : "Drag & Drop your Excel or CSV file here"}
                </div>
                <div className="hw-bulk-drop-sub">
                  Supports .xlsx, .xls, and .csv files
                </div>
                <span className="hw-bulk-browse-btn">
                  {fileName ? "Change File" : "Browse Computer"}
                </span>
                <input
                  type="file"
                  ref={fileInputRef}
                  style={{ display: "none" }}
                  accept=".xlsx, .xls, .csv, text/csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel"
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      handleFile(e.target.files[0]);
                    }
                  }}
                />
              </div>
            </div>
          )}

          {/* Tab 2: Copy-Paste Data */}
          {activeTab === "paste" && (
            <div className="hw-bulk-textarea-wrap">
              <label>Paste Rows from Excel / Spreadsheet / CSV:</label>
              <textarea
                className="hw-bulk-textarea"
                placeholder="Name, Email, Phone, Group, Type, Menu, Companions&#10;Rahul Sharma, rahul@example.com, 9876543210, Groom Family, Adult, Veg, 1&#10;Pooja Patel, pooja@example.com, 9876543211, Bride Friends, Adult, NonVeg, 0"
                value={rawPastedText}
                onChange={(e) => setRawPastedText(e.target.value)}
              />
              <div className="d-flex justify-content-between align-items-center mt-2">
                <span className="hw-bulk-textarea-hint">
                  Header row is optional. Separate columns with commas or tabs.
                </span>
                <button
                  type="button"
                  className="hw-bulk-template-btn"
                  style={{ background: "#fff0f6", color: "#ed1173", borderColor: "#f9b6d6" }}
                  onClick={handleParsePastedText}
                >
                  <FaCheck /> Parse Pasted Text
                </button>
              </div>
            </div>
          )}

          {/* Tab 3: Photo of a written or printed list */}
          {activeTab === "photo" && (
            <div>
              <div
                className={`hw-bulk-dropzone ${isReadingPhoto ? "reading" : ""}`}
                onClick={() => !isReadingPhoto && photoInputRef.current?.click()}
                style={isReadingPhoto ? { cursor: "wait", opacity: 0.75 } : undefined}
              >
                {isReadingPhoto ? (
                  <>
                    <FaSpinner className="hw-bulk-drop-icon fa-spin" />
                    <div className="hw-bulk-drop-title">Reading the names off your photo…</div>
                    <div className="hw-bulk-drop-sub">This takes a few seconds.</div>
                  </>
                ) : (
                  <>
                    <FaCamera className="hw-bulk-drop-icon" />
                    <div className="hw-bulk-drop-title">
                      {photoName ? `Selected: ${photoName}` : "Photograph your guest list"}
                    </div>
                    <div className="hw-bulk-drop-sub">
                      A diary page, a printed sheet or a screenshot. One page at a time,
                      straight on and in good light. Up to 4 MB.
                    </div>
                    <span className="hw-bulk-browse-btn">
                      {photoName ? "Use a Different Photo" : "Take or Choose a Photo"}
                    </span>
                  </>
                )}
                <input
                  type="file"
                  ref={photoInputRef}
                  style={{ display: "none" }}
                  accept="image/jpeg, image/png, image/webp, image/*"
                  // Opens the camera straight away on a phone, which is where
                  // most of these photos are taken.
                  capture="environment"
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) handlePhoto(e.target.files[0]);
                    // Cleared so choosing the same file twice still fires.
                    e.target.value = "";
                  }}
                />
              </div>

              <div className="hw-bulk-textarea-hint mt-2">
                Names read off a photo are a starting point, not the final list — check
                every spelling and number below before importing. The photo is read by
                our AI service and is not stored.
              </div>

              {photoPreview && !isReadingPhoto && (
                <div className="hw-bulk-photo-preview mt-3">
                  <img src={photoPreview} alt="The guest list you photographed" />
                </div>
              )}
            </div>
          )}

          {/* Error Message */}
          {errorMsg && (
            <div className="alert alert-danger mt-3 py-2 px-3 fs-13 d-flex align-items-center gap-2">
              <FaTimes /> {errorMsg}
            </div>
          )}

          {/* Preview Table */}
          {parsedGuests.length > 0 && (
            <div className="hw-bulk-preview-wrap">
              <div className="hw-bulk-preview-header">
                <div className="hw-bulk-preview-title">
                  <span>Guest Preview</span>
                  <span className="hw-bulk-count-badge">
                    {parsedGuests.length} Guests Ready
                  </span>
                  {droppedRows > 0 && (
                    <span className="hw-bulk-dropped-note">
                      {droppedRows} row{droppedRows === 1 ? "" : "s"} skipped
                      {droppedRows === 1 ? " - it has" : " - they have"} no name
                    </span>
                  )}
                </div>

                {availableGroups.length > 0 && (
                  <div className="hw-bulk-group-select-wrap">
                    <span>Assign All to Group:</span>
                    <select
                      className="hw-bulk-group-select"
                      value={selectedGlobalGroup}
                      onChange={(e) => setSelectedGlobalGroup(e.target.value)}
                    >
                      <option value="">Use file groups / No Group</option>
                      {availableGroups.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="hw-bulk-table-wrap">
                <table className="hw-bulk-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Guest Name</th>
                      <th>City / Group</th>
                      <th>Email</th>
                      <th>Phone</th>
                      <th>Type</th>
                      <th>Menu</th>
                      <th>+1s</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {parsedGuests.map((guest, idx) => (
                      <tr key={guest._tempId}>
                        <td style={{ color: "#94a3b8" }}>{idx + 1}</td>
                        <td style={{ fontWeight: 600 }}>{guest.name}</td>
                        <td style={{ fontWeight: 500, color: "#ed1173" }}>
                          {selectedGlobalGroup
                            ? availableGroups.find(
                                (g) => String(g.id) === String(selectedGlobalGroup)
                              )?.name || "—"
                            : guest.city || guest.groupName || "—"}
                        </td>
                        <td>{guest.email || "—"}</td>
                        <td>{guest.phone_number || "—"}</td>
                        <td>
                          <span
                            className="hw-bulk-pill"
                            style={{
                              background: guest.type === "Child" ? "#e0f2fe" : "#f1f5f9",
                              color: guest.type === "Child" ? "#0369a1" : "#475569",
                            }}
                          >
                            {guest.type}
                          </span>
                        </td>
                        <td>
                          <span
                            className={`hw-bulk-pill ${
                              guest.menu === "NonVeg"
                                ? "hw-bulk-pill-nonveg"
                                : "hw-bulk-pill-veg"
                            }`}
                          >
                            {guest.menu}
                          </span>
                        </td>
                        <td>{guest.companions || 0}</td>
                        <td>
                          <button
                            type="button"
                            className="hw-bulk-remove-row"
                            title="Remove guest"
                            onClick={() => removeRow(guest._tempId)}
                          >
                            <FaTrash />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="hw-bulk-footer">
          <button
            type="button"
            className="hw-bulk-btn-cancel"
            onClick={handleClose}
            disabled={isSubmitting}
          >
            Cancel
          </button>
          <button
            type="button"
            className="hw-bulk-btn-submit"
            onClick={handleSubmitBulk}
            disabled={isSubmitting || parsedGuests.length === 0}
          >
            {isSubmitting ? (
              <>
                <FaSpinner className="fa-spin" /> Importing Guests...
              </>
            ) : (
              <>
                <FaCheck /> Import {parsedGuests.length} Guest{parsedGuests.length === 1 ? "" : "s"}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default BulkImportModal;
