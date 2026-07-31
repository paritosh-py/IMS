var API = "/api/uoms";

var currentMode = "new";
var isEditMode = false;
var currentId = null;
var allUoms = [];
var originalPayload = null;
var guard = null;

var uomIdInput = document.getElementById("uom_id");
var uomCodeInput = document.getElementById("uom_code");
var uomNameInput = document.getElementById("uom_name");
var btnUomCodeInfo = document.getElementById("btnUomCodeInfo");

var btnToggleFind = document.getElementById("btnToggleFind");
var btnToggleNew = document.getElementById("btnToggleNew");
var saveButton = document.getElementById("save_button");
var updateButton = document.getElementById("update_button");
var btnPrev = document.getElementById("btnPrev");
var btnNext = document.getElementById("btnNext");
var btnExit = document.getElementById("btnExit");

var dropdownPanel = document.getElementById("dropdownPanel");
var dropdownSearch = document.getElementById("dropdownSearch");
var dropdownBody = document.getElementById("dropdownBody");

var bannerTimeout = null;
function showBanner(message, type) {
    if (type === undefined) type = "success";
    var banner = document.getElementById("notification_banner");
    if (!banner) return;

    if (bannerTimeout) clearTimeout(bannerTimeout);

    banner.textContent = message;
    banner.className = "notification-banner " + type + " show";
    banner.classList.remove("hidden");

    bannerTimeout = setTimeout(function() {
        banner.classList.remove("show");
        setTimeout(function() {
            banner.classList.add("hidden");
        }, 300);
    }, 3500);
}

function createFormGuard(formEl) {
    var dirty = false;
    var markDirty = function() { dirty = true; };
    formEl.addEventListener("input", markDirty);
    formEl.addEventListener("change", markDirty);

    return {
        isDirty: function() { return dirty; },
        markClean: function() { dirty = false; },
        markDirty: markDirty,
        run: function(action, saveFn) {
            if (!dirty) {
                action();
                return;
            }
            showThreeWayConfirm("You have unsaved changes. Do you want to save/update before continuing?")
                .then(function(choice) {
                    if (choice === "cancel") return;
                    if (choice === "yes" && typeof saveFn === "function") {
                        return Promise.resolve(saveFn()).then(function(ok) {
                            if (!ok) return;
                            dirty = false;
                            action();
                        });
                    }
                    dirty = false;
                    action();
                });
        }
    };
}

function saveOrUpdate() {
    return isEditMode ? doUpdate(false) : doSave(false);
}

function showConfirm(message, yesLabel, noLabel) {
    if (yesLabel === undefined) yesLabel = "Yes";
    if (noLabel === undefined) noLabel = "No";
    return new Promise(function(resolve) {
        var overlay = document.getElementById("notification_overlay");
        var box = document.getElementById("notification_box");
        var icon = document.getElementById("notification_icon");
        var msg = document.getElementById("notification_message");
        var actions = document.getElementById("notification_actions");

        box.className = "notification-box confirm";
        if (icon) icon.style.display = "none";
        msg.textContent = message;

        actions.innerHTML =
            '<button type="button" class="btn notification-btn-ok" id="modalYesBtn"></button>' +
            '<button type="button" class="btn notification-btn-cancel" id="modalNoBtn"></button>';
        overlay.querySelector("#modalYesBtn").textContent = yesLabel;
        overlay.querySelector("#modalNoBtn").textContent = noLabel;

        function close(result) {
            overlay.classList.add("hidden");
            resolve(result);
        }

        overlay.querySelector("#modalYesBtn").addEventListener("click", function() { close(true); });
        overlay.querySelector("#modalNoBtn").addEventListener("click", function() { close(false); });

        overlay.classList.remove("hidden");
    });
}

function showThreeWayConfirm(message, yesLabel, noLabel, cancelLabel) {
    if (yesLabel === undefined) yesLabel = "Yes";
    if (noLabel === undefined) noLabel = "No";
    if (cancelLabel === undefined) cancelLabel = "Cancel";
    return new Promise(function(resolve) {
        var overlay = document.getElementById("notification_overlay");
        var box = document.getElementById("notification_box");
        var icon = document.getElementById("notification_icon");
        var msg = document.getElementById("notification_message");
        var actions = document.getElementById("notification_actions");

        box.className = "notification-box confirm";
        if (icon) icon.style.display = "none";
        msg.textContent = message;

        actions.innerHTML =
            '<button type="button" class="btn notification-btn-ok" id="uwYesBtn"></button>' +
            '<button type="button" class="btn notification-btn-cancel" id="uwNoBtn"></button>' +
            '<button type="button" class="btn notification-btn-cancel" id="uwCancelBtn"></button>';
        overlay.querySelector("#uwYesBtn").textContent = yesLabel;
        overlay.querySelector("#uwNoBtn").textContent = noLabel;
        overlay.querySelector("#uwCancelBtn").textContent = cancelLabel;

        function close(result) {
            overlay.classList.add("hidden");
            resolve(result);
        }

        overlay.querySelector("#uwYesBtn").addEventListener("click", function() { close("yes"); });
        overlay.querySelector("#uwNoBtn").addEventListener("click", function() { close("no"); });
        overlay.querySelector("#uwCancelBtn").addEventListener("click", function() { close("cancel"); });

        overlay.classList.remove("hidden");
    });
}

function switchMode(mode, clearFormFlag) {
    if (clearFormFlag === undefined) clearFormFlag = true;
    currentMode = mode;
    var idWrap = document.getElementById("uom_id_wrap");

    if (mode === "new") {
        btnToggleNew.classList.add("active");
        btnToggleFind.classList.remove("active");
        setMode("save");

        var afterLoad;
        if (clearFormFlag) {
            clearForm();
            afterLoad = loadNextId();
        } else {
            afterLoad = Promise.resolve();
        }

        return afterLoad.then(function() {
            uomIdInput.placeholder = "";
            uomIdInput.style.cursor = "default";
            if (idWrap) idWrap.classList.remove("find-mode-active");
            setFieldsDisabled(false);
        });
    } else {
        btnToggleFind.classList.add("active");
        btnToggleNew.classList.remove("active");
        setMode("update");

        if (clearFormFlag) {
            clearForm();
            currentId = null;
            uomIdInput.value = "";
        }
        uomIdInput.placeholder = "";
        uomIdInput.style.cursor = "pointer";
        if (idWrap) idWrap.classList.add("find-mode-active");

        if (clearFormFlag) {
            setFieldsDisabled(true);
            showDropdown();
        } else {
            setFieldsDisabled(false);
        }
        return Promise.resolve();
    }
}

function setFieldsDisabled(disabled) {
    uomCodeInput.disabled = disabled;
    uomNameInput.disabled = disabled;
}

function setMode(mode) {
    if (mode === "save") {
        saveButton.style.display = "inline-block";
        updateButton.style.display = "none";
        isEditMode = false;
    } else {
        saveButton.style.display = "none";
        updateButton.style.display = "inline-block";
        isEditMode = true;
    }
}

function loadNextId() {
    return fetch(API + "/next-id")
        .then(function(res) { return res.json(); })
        .then(function(data) {
            uomIdInput.value = data.nextId || "";
            currentId = null;
        })
        .catch(function(e) {
            console.error("Failed to load next ID", e);
        });
}

function fetchAllUoms() {
    return fetch(API)
        .then(function(res) { return res.json(); })
        .then(function(data) {
            allUoms = Array.isArray(data) ? data : [];
            renderDropdownRows(allUoms);
        })
        .catch(function(e) {
            console.error("Failed to fetch UOMs", e);
        });
}

function showDropdown() {
    if (allUoms && allUoms.length > 0) {
        dropdownPanel.classList.remove("hidden");
        dropdownSearch.value = "";
        renderDropdownRows(allUoms);
        dropdownSearch.focus();
    } else {
        fetchAllUoms().then(function() {
            dropdownPanel.classList.remove("hidden");
            dropdownSearch.value = "";
            renderDropdownRows(allUoms);
            dropdownSearch.focus();
        });
    }
}


function hideDropdown() {
    dropdownPanel.classList.add("hidden");
}

function renderDropdownRows(list) {
    dropdownBody.innerHTML = "";
    if (!list.length) {
        dropdownBody.innerHTML = '<tr><td colspan="2" style="text-align:center;color:#aaa;padding:14px;">No records found</td></tr>';
        return;
    }
    list.forEach(function(u) {
        var tr = document.createElement("tr");
        tr.dataset.id = u.uom_id;
        tr.innerHTML = "<td>" + u.uom_id + "</td><td>" + (u.uom_name || "") + " (" + (u.uom_code || "") + ")</td>";
        tr.addEventListener("click", function() {
            guard.run(function() { selectRow(u); }, saveOrUpdate);
        });
        dropdownBody.appendChild(tr);
    });
}

function selectRow(u) {
    clearErrors();
    loadRecord(u.uom_id);
}

function loadRecord(id) {
    return fetch(API + "/" + id)
        .then(function(res) {
            if (!res.ok) throw new Error("UOM not found");
            return res.json();
        })
        .then(function(u) {
            populateForm(u);
            hideDropdown();
            setFieldsDisabled(false);
            switchMode("find", false);
        })
        .catch(function(e) {
            showBanner(e.message, "error");
        });
}

function populateForm(u) {
    currentId = u.uom_id;
    uomIdInput.value = u.uom_id;
    uomCodeInput.value = u.uom_code || "";
    uomNameInput.value = u.uom_name || "";

    originalPayload = getPayload();
    if (guard) guard.markClean();
}

function clearForm() {
    uomIdInput.value = "";
    uomCodeInput.value = "";
    uomNameInput.value = "";
    clearErrors();
    originalPayload = null;
    if (guard) guard.markClean();
}

function clearErrors() {
    var errs = document.querySelectorAll(".field-error");
    errs.forEach(function(el) { el.remove(); });
    var inputs = document.querySelectorAll(".input-error");
    inputs.forEach(function(el) { el.classList.remove("input-error"); });
}

function showFieldError(el, msg) {
    if (!el) return;
    el.classList.add("input-error");
    var err = document.createElement("div");
    err.className = "field-error";
    err.style.color = "#dc3545";
    err.style.fontSize = "12px";
    err.style.marginTop = "4px";
    err.textContent = msg;
    if (el.parentNode) {
        el.parentNode.appendChild(err);
    }
}

function getPayload() {
    return {
        uom_code: uomCodeInput.value.trim().toUpperCase(),
        uom_name: uomNameInput.value.trim()
    };
}

function validateForm() {
    clearErrors();
    var isValid = true;
    var payload = getPayload();

    if (!payload.uom_code) {
        showFieldError(uomCodeInput, "UOM Code is required");
        isValid = false;
    }
    if (!payload.uom_name) {
        showFieldError(uomNameInput, "UOM Name is required");
        isValid = false;
    }
    return isValid;
}

function doSave(userInitiated) {
    if (userInitiated === undefined) userInitiated = true;
    if (!validateForm()) return Promise.resolve(false);

    var payload = getPayload();
    return fetch(API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
    })
        .then(function(res) {
            return res.json().then(function(data) {
                return { ok: res.ok, status: res.status, data: data };
            });
        })
        .then(function(resObj) {
            if (!resObj.ok) {
                showBanner(resObj.data.message || "Failed to save UOM", "error");
                return false;
            }
            showBanner("UOM saved successfully!", "success");
            if (guard) guard.markClean();
            switchMode("new");
            return true;
        })
        .catch(function(e) {
            showBanner("Network error while saving", "error");
            return false;
        });
}

function doUpdate(userInitiated) {
    if (userInitiated === undefined) userInitiated = true;
    if (!currentId) {
        showBanner("Please select a UOM to update", "warning");
        return Promise.resolve(false);
    }
    if (!validateForm()) return Promise.resolve(false);

    var payload = getPayload();
    return fetch(API + "/" + currentId, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
    })
        .then(function(res) {
            return res.json().then(function(data) {
                return { ok: res.ok, status: res.status, data: data };
            });
        })
        .then(function(resObj) {
            if (!resObj.ok) {
                showBanner(resObj.data.message || "Failed to update UOM", "error");
                return false;
            }
            showBanner("UOM updated successfully!", "success");
            if (guard) guard.markClean();
            loadRecord(currentId);
            return true;
        })
        .catch(function(e) {
            showBanner("Network error while updating", "error");
            return false;
        });
}

// ── Event Listeners ──

document.addEventListener("DOMContentLoaded", function() {
    guard = createFormGuard(document.getElementById("mainForm"));
    fetchAllUoms();
    switchMode("new");

    uomCodeInput.addEventListener("input", function() {
        uomCodeInput.value = uomCodeInput.value.toUpperCase();
    });

    if (btnUomCodeInfo) {
        btnUomCodeInfo.addEventListener("click", function() {
            showBanner("UOM Code is an abbreviated short code (e.g. KG, PCS, LTR).", "info");
        });
    }
});

btnToggleFind.addEventListener("click", function() {
    if (currentMode === "find") return;
    guard.run(function() { switchMode("find"); }, saveOrUpdate);
});

btnToggleNew.addEventListener("click", function() {
    if (currentMode === "new") return;
    guard.run(function() { switchMode("new"); }, saveOrUpdate);
});

uomIdInput.addEventListener("click", function() {
    if (currentMode === "find") {
        showDropdown();
    }
});

dropdownSearch.addEventListener("input", function() {
    var q = dropdownSearch.value.trim().toLowerCase();
    var filtered = allUoms.filter(function(u) {
        return (u.uom_id && String(u.uom_id).toLowerCase().includes(q)) ||
            (u.uom_code && u.uom_code.toLowerCase().includes(q)) ||
            (u.uom_name && u.uom_name.toLowerCase().includes(q));
    });
    renderDropdownRows(filtered);
});

dropdownPanel.addEventListener("click", function(e) { e.stopPropagation(); });

document.addEventListener("click", function(e) {
    if (dropdownPanel && !dropdownPanel.contains(e.target) && e.target !== uomIdInput && e.target !== btnToggleFind && !btnToggleFind.contains(e.target)) {
        hideDropdown();
    }
});

saveButton.addEventListener("click", function() {
    doSave(true);
});

updateButton.addEventListener("click", function() {
    doUpdate(true);
});

btnPrev.addEventListener("click", function() {
    guard.run(function() {
        clearErrors();
        var idVal = parseInt(uomIdInput.value);
        if (!idVal) return;
        if (currentMode === "new") {
            var prevRecord = null;
            for (var i = 0; i < allUoms.length; i++) {
                if (allUoms[i].uom_id < idVal) prevRecord = allUoms[i];
                else break;
            }
            if (!prevRecord) {
                showBanner("No previous record found.", "warning");
                return;
            }
            switchMode("find", false).then(function() { loadRecord(prevRecord.uom_id); });
            return;
        }
        var idx = allUoms.findIndex(function(u) { return u.uom_id === idVal; });
        if (idx <= 0) {
            showBanner("No previous record found.", "warning");
        } else {
            loadRecord(allUoms[idx - 1].uom_id);
        }
    }, saveOrUpdate);
});

btnNext.addEventListener("click", function() {
    guard.run(function() {
        clearErrors();
        var idVal = parseInt(uomIdInput.value);
        if (!idVal) return;
        if (currentMode === "new") {
            var nextRecord = null;
            for (var i = 0; i < allUoms.length; i++) {
                if (allUoms[i].uom_id > idVal) { nextRecord = allUoms[i]; break; }
            }
            if (!nextRecord) {
                showBanner("No next record found.", "warning");
                return;
            }
            switchMode("find", false).then(function() { loadRecord(nextRecord.uom_id); });
            return;
        }
        var idx = allUoms.findIndex(function(u) { return u.uom_id === idVal; });
        if (idx === -1 || idx >= allUoms.length - 1) {
            showBanner("No next record found.", "warning");
        } else {
            loadRecord(allUoms[idx + 1].uom_id);
        }
    }, saveOrUpdate);
});

btnExit.addEventListener("click", function() {
    guard.run(function() {
        showConfirm("Are you sure you want to exit?", "Yes", "No")
            .then(function(confirmed) {
                if (confirmed) {
                    window.location.href = "about:blank";
                }
            });
    }, saveOrUpdate);
});
