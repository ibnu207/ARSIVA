
// =====================================
// ARSIVA - DIGITAL ARCHIVE MANAGEMENT
// Developed by Ibnu
// =====================================

// LOGIN
const USERNAME = "admin";
const PASSWORD = "admin123";

const loginPage = document.getElementById("loginPage");
const loadingScreen = document.getElementById("loadingScreen");
const app = document.getElementById("app");

document.getElementById("loginForm").addEventListener("submit", function(e) {
    e.preventDefault();

    const user = document.getElementById("username").value;
    const pass = document.getElementById("password").value;
    const error = document.getElementById("loginError");

    if (user === USERNAME && pass === PASSWORD) {
        error.textContent = "";
        loginPage.classList.add("hidden");
        loadingScreen.classList.remove("hidden");

        setTimeout(async () => {
            try {
                await loadAll();
                loadingScreen.classList.add("hidden");
                app.classList.remove("hidden");
                showPage("dashboard");
            } catch (err) {
                loadingScreen.classList.add("hidden");
                loginPage.classList.remove("hidden");
                error.textContent = "Database gagal dibuka. Coba muat ulang halaman.";
                console.error(err);
            }
        }, 2200);

    } else {
        error.textContent = "Username atau password salah!";
    }
});


// LOGOUT
document.getElementById("logoutBtn").addEventListener("click", function() {
    if (confirm("Apakah Anda yakin ingin keluar?")) {
        app.classList.add("hidden");
        loginPage.classList.remove("hidden");
        document.getElementById("loginForm").reset();
        document.getElementById("password").value = "";
    }
});


// =====================================
// DATABASE INDEXEDDB
// =====================================

let db;

function openDatabase() {
    return new Promise((resolve, reject) => {

        const request = indexedDB.open("ARSIVA_DATABASE", 1);

        request.onupgradeneeded = function(e) {
            const database = e.target.result;

            if (!database.objectStoreNames.contains("documents")) {
                database.createObjectStore("documents", {
                    keyPath: "id",
                    autoIncrement: true
                });
            }
        };

        request.onsuccess = function(e) {
            db = e.target.result;
            resolve(db);
        };

        request.onerror = function() {
            reject(request.error);
        };
    });
}


// MENYIMPAN DATA
function saveDocument(data) {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction("documents", "readwrite");
        const store = transaction.objectStore("documents");

        const request = store.put(data);

        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}


// MENGAMBIL SEMUA DATA
function getDocuments() {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction("documents", "readonly");
        const request = transaction.objectStore("documents").getAll();

        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}


// MENGHAPUS DATA
function deleteDocument(id) {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction("documents", "readwrite");
        const request = transaction.objectStore("documents").delete(id);

        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
    });
}


// MEMBUKA DATABASE DAN MEMUAT DATA
let documents = [];

async function loadAll() {
    await openDatabase();
    documents = await getDocuments();
    renderDashboard();
}


// =====================================
// NAVIGASI HALAMAN
// =====================================

let currentPage = "dashboard";

document.querySelectorAll("[data-page]").forEach(button => {
    button.addEventListener("click", function() {
        showPage(this.dataset.page);
    });
});

function showPage(page) {
    currentPage = page;

    document.getElementById("dashboardPage").classList.add("hidden");
    document.getElementById("archivePage").classList.add("hidden");

    document.querySelectorAll(".nav-item").forEach(item => {
        item.classList.remove("active");
    });

    const titles = {
        dashboard: "Dashboard",
        incoming: "Surat Masuk",
        outgoing: "Surat Keluar",
        all: "Semua Arsip"
    };

    document.getElementById("pageTitle").textContent = titles[page];

    if (page === "dashboard") {
        document.getElementById("dashboardPage").classList.remove("hidden");
        renderDashboard();
    } else {
        document.getElementById("archivePage").classList.remove("hidden");

        document.getElementById("archiveHeading").textContent =
            titles[page];

        const activeButton = document.querySelector(
            `.nav-item[data-page="${page}"]`
        );

        if (activeButton) activeButton.classList.add("active");

        document.getElementById("searchInput").value = "";
        renderTable();
    }
}


// =====================================
// DASHBOARD
// =====================================

function renderDashboard() {

    const incoming = documents.filter(d => d.type === "Masuk").length;
    const outgoing = documents.filter(d => d.type === "Keluar").length;

    document.getElementById("totalIncoming").textContent = incoming;
    document.getElementById("totalOutgoing").textContent = outgoing;
    document.getElementById("totalAll").textContent = documents.length;

    const recent = [...documents]
        .sort((a, b) => b.id - a.id)
        .slice(0, 5);

    const table = document.getElementById("recentTable");

    if (recent.length === 0) {
        table.innerHTML = `
            <tr>
                <td colspan="4" style="text-align:center">
                    Belum ada data surat.
                </td>
            </tr>`;
        return;
    }

    table.innerHTML = recent.map(d => `
        <tr>
            <td>
                <span class="type-badge ${d.type === "Keluar" ? "out" : ""}">
                    ${escapeHTML(d.type)}
                </span>
            </td>
            <td>${escapeHTML(d.number)}</td>
            <td>${escapeHTML(d.subject)}</td>
            <td>${escapeHTML(d.date)}</td>
        </tr>
    `).join("");
}


// =====================================
// FORM TAMBAH SURAT
// =====================================

const modal = document.getElementById("modal");
const documentForm = document.getElementById("documentForm");

document.getElementById("addBtn").addEventListener("click", function() {
    documentForm.reset();

    document.getElementById("editId").value = "";
    document.getElementById("modalTitle").textContent = "Tambah Surat";
    document.getElementById("existingFiles").innerHTML = "";

    if (currentPage === "incoming") {
        document.getElementById("docType").value = "Masuk";
    }

    if (currentPage === "outgoing") {
        document.getElementById("docType").value = "Keluar";
    }

    modal.classList.remove("hidden");
});

document.getElementById("closeModal").addEventListener("click", closeModal);

function closeModal() {
    modal.classList.add("hidden");
}


// =====================================
// MENYIMPAN SURAT DAN FILE
// =====================================

documentForm.addEventListener("submit", async function(e) {

    e.preventDefault();

    const idValue = document.getElementById("editId").value;

    const existing = idValue
        ? documents.find(d => d.id === Number(idValue))
        : null;

    const newFiles = Array.from(
        document.getElementById("docFiles").files
    );

    const files = existing
        ? [...(existing.files || []), ...newFiles]
        : newFiles;

    const data = {
        type: document.getElementById("docType").value,
        number: document.getElementById("docNumber").value.trim(),
        subject: document.getElementById("docSubject").value.trim(),
        person: document.getElementById("docPerson").value.trim(),
        date: document.getElementById("docDate").value,
        notes: document.getElementById("docNotes").value.trim(),
        files: files,
        updatedAt: new Date().toISOString()
    };

    if (!data.number || !data.subject || !data.person || !data.date) {
        alert("Mohon lengkapi seluruh data surat.");
        return;
    }

    if (existing) {
        data.id = existing.id;
    }

    try {
        await saveDocument(data);
        documents = await getDocuments();

        closeModal();
        documentForm.reset();

        renderDashboard();

        if (currentPage !== "dashboard") {
            renderTable();
        }

        alert("Data surat berhasil disimpan!");

    } catch (error) {
        console.error(error);
        alert(
            "Penyimpanan gagal. Kapasitas penyimpanan browser mungkin sudah penuh."
        );
    }
});


// =====================================
// MENAMPILKAN DATA SURAT
// =====================================

function renderTable() {

    let filtered = [...documents];

    if (currentPage === "incoming") {
        filtered = filtered.filter(d => d.type === "Masuk");
    }

    if (currentPage === "outgoing") {
        filtered = filtered.filter(d => d.type === "Keluar");
    }

    const keyword = document.getElementById("searchInput")
        .value.toLowerCase();

    filtered = filtered.filter(d =>
        d.number.toLowerCase().includes(keyword) ||
        d.subject.toLowerCase().includes(keyword) ||
        d.person.toLowerCase().includes(keyword)
    );

    filtered.sort((a, b) => b.id - a.id);

    const table = document.getElementById("archiveTable");
    const empty = document.getElementById("emptyMessage");

    empty.classList.toggle("hidden", filtered.length !== 0);

    if (filtered.length === 0) {
        table.innerHTML = "";
        return;
    }

    table.innerHTML = filtered.map(d => {

        const fileCount = (d.files || []).length;

        return `
        <tr>
            <td>
                <span class="type-badge ${d.type === "Keluar" ? "out" : ""}">
                    ${escapeHTML(d.type)}
                </span>
            </td>

            <td>${escapeHTML(d.number)}</td>

            <td>${escapeHTML(d.subject)}</td>

            <td>${escapeHTML(d.date)}</td>

            <td>${fileCount} file</td>

            <td>
                <div class="action-buttons">
                    <button onclick="editDocument(${d.id})">Edit</button>
                    <button onclick="downloadFiles(${d.id})">File</button>
                    <button class="delete"
                        onclick="removeDocument(${d.id})">Hapus</button>
                </div>
            </td>
        </tr>`;
    }).join("");
}


// PENCARIAN
document.getElementById("searchInput").addEventListener("input", renderTable);


// =====================================
// EDIT SURAT
// =====================================

window.editDocument = function(id) {

    const d = documents.find(item => item.id === id);

    if (!d) return;

    document.getElementById("editId").value = d.id;
    document.getElementById("docType").value = d.type;
    document.getElementById("docNumber").value = d.number;
    document.getElementById("docSubject").value = d.subject;
    document.getElementById("docPerson").value = d.person;
    document.getElementById("docDate").value = d.date;
    document.getElementById("docNotes").value = d.notes || "";

    document.getElementById("docFiles").value = "";

    document.getElementById("modalTitle").textContent = "Edit Surat";

    const files = d.files || [];

    document.getElementById("existingFiles").innerHTML =
        files.length
        ? `<p>File yang sudah tersimpan: ${files.length} dokumen. File lama akan tetap dipertahankan.</p>`
        : `<p>Belum ada lampiran.</p>`;

    modal.classList.remove("hidden");
};


// =====================================
// HAPUS SURAT
// =====================================

window.removeDocument = async function(id) {

    const confirmDelete = confirm(
        "Apakah Anda yakin ingin menghapus arsip surat ini?"
    );

    if (!confirmDelete) return;

    try {
        await deleteDocument(id);
        documents = await getDocuments();

        renderDashboard();
        renderTable();

        alert("Arsip berhasil dihapus.");

    } catch (error) {
        alert("Gagal menghapus arsip.");
        console.error(error);
    }
};


// =====================================
// DOWNLOAD FILE
// =====================================

window.downloadFiles = function(id) {

    const d = documents.find(item => item.id === id);

    if (!d || !d.files || d.files.length === 0) {
        alert("Surat ini belum memiliki lampiran.");
        return;
    }

    d.files.forEach((file, index) => {

        const url = URL.createObjectURL(file);
        const link = document.createElement("a");

        link.href = url;
        link.download = file.name || `dokumen-${index + 1}`;

        document.body.appendChild(link);
        link.click();
        link.remove();

        setTimeout(() => URL.revokeObjectURL(url), 10000);
    });
};


// =====================================
// MENGAMANKAN TEKS HTML
// =====================================

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}


// =====================================
// INFORMASI KAPASITAS PENYIMPANAN
// =====================================

async function checkStorage() {
    if (navigator.storage && navigator.storage.estimate) {
        const estimate = await navigator.storage.estimate();

        console.log("Kapasitas terpakai:",
            estimate.usage, "bytes");

        console.log("Perkiraan kuota:",
            estimate.quota, "bytes");
    }
}

checkStorage();
