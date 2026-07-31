var API = "/api/warehouses";

var currentMode = "new";
var isEditMode = false;
var currentId = null;
var allWarehouses = [];
var originalPayload = null;
var guard = null;

var warehouseIdInput = document.getElementById("warehouse_id");
var warehouseNameInput = document.getElementById("warehouse_name");
var locationInput = document.getElementById("location_input");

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
    var idWrap = document.getElementById("warehouse_id_wrap");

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
            warehouseIdInput.placeholder = "";
            warehouseIdInput.style.cursor = "default";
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
            warehouseIdInput.value = "";
        }
        warehouseIdInput.placeholder = "";
        warehouseIdInput.style.cursor = "pointer";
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
    warehouseNameInput.disabled = disabled;
    locationInput.disabled = disabled;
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
            warehouseIdInput.value = data.nextId || "";
            currentId = null;
        })
        .catch(function(e) {
            console.error("Failed to load next ID", e);
        });
}

function fetchAllWarehouses() {
    return fetch(API)
        .then(function(res) { return res.json(); })
        .then(function(data) {
            allWarehouses = Array.isArray(data) ? data : [];
            renderDropdownRows(allWarehouses);
        })
        .catch(function(e) {
            console.error("Failed to fetch warehouses", e);
        });
}

function showDropdown() {
    if (allWarehouses && allWarehouses.length > 0) {
        dropdownPanel.classList.remove("hidden");
        dropdownSearch.value = "";
        renderDropdownRows(allWarehouses);
        dropdownSearch.focus();
    } else {
        fetchAllWarehouses().then(function() {
            dropdownPanel.classList.remove("hidden");
            dropdownSearch.value = "";
            renderDropdownRows(allWarehouses);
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
        dropdownBody.innerHTML = '<tr><td colspan="3" style="text-align:center;color:#aaa;padding:14px;">No records found</td></tr>';
        return;
    }
    list.forEach(function(w) {
        var tr = document.createElement("tr");
        tr.dataset.id = w.warehouse_id;
        tr.innerHTML = "<td>" + w.warehouse_id + "</td><td>" + (w.warehouse_name || "") + "</td><td>" + (w.location || "") + "</td>";
        tr.addEventListener("click", function() {
            guard.run(function() { selectRow(w); }, saveOrUpdate);
        });
        dropdownBody.appendChild(tr);
    });
}

function selectRow(w) {
    clearErrors();
    loadRecord(w.warehouse_id);
}

function loadRecord(id) {
    return fetch(API + "/" + id)
        .then(function(res) {
            if (!res.ok) throw new Error("Warehouse not found");
            return res.json();
        })
        .then(function(w) {
            populateForm(w);
            hideDropdown();
            setFieldsDisabled(false);
            switchMode("find", false);
        })
        .catch(function(e) {
            showBanner(e.message, "error");
        });
}

function populateForm(w) {
    currentId = w.warehouse_id;
    warehouseIdInput.value = w.warehouse_id;
    warehouseNameInput.value = w.warehouse_name || "";
    locationInput.value = w.location || "";

    originalPayload = getPayload();
    if (guard) guard.markClean();
}

function clearForm() {
    warehouseIdInput.value = "";
    warehouseNameInput.value = "";
    locationInput.value = "";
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
        warehouse_name: warehouseNameInput.value.trim(),
        location: locationInput.value.trim()
    };
}

function validateForm() {
    clearErrors();
    var isValid = true;
    var payload = getPayload();

    if (!payload.warehouse_name) {
        showFieldError(warehouseNameInput, "Warehouse Name is required");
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
                showBanner(resObj.data.message || "Failed to save warehouse", "error");
                return false;
            }
            showBanner("Warehouse saved successfully!", "success");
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
        showBanner("Please select a warehouse to update", "warning");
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
                showBanner(resObj.data.message || "Failed to update warehouse", "error");
                return false;
            }
            showBanner("Warehouse updated successfully!", "success");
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
    fetchAllWarehouses();
    switchMode("new");
});

btnToggleFind.addEventListener("click", function() {
    if (currentMode === "find") return;
    guard.run(function() { switchMode("find"); }, saveOrUpdate);
});

btnToggleNew.addEventListener("click", function() {
    if (currentMode === "new") return;
    guard.run(function() { switchMode("new"); }, saveOrUpdate);
});

warehouseIdInput.addEventListener("click", function() {
    if (currentMode === "find") {
        showDropdown();
    }
});

dropdownSearch.addEventListener("input", function() {
    var q = dropdownSearch.value.trim().toLowerCase();
    var filtered = allWarehouses.filter(function(w) {
        return (w.warehouse_id && String(w.warehouse_id).toLowerCase().includes(q)) ||
            (w.warehouse_name && w.warehouse_name.toLowerCase().includes(q)) ||
            (w.location && w.location.toLowerCase().includes(q));
    });
    renderDropdownRows(filtered);
});

dropdownPanel.addEventListener("click", function(e) { e.stopPropagation(); });

document.addEventListener("click", function(e) {
    if (dropdownPanel && !dropdownPanel.contains(e.target) && e.target !== warehouseIdInput && e.target !== btnToggleFind && !btnToggleFind.contains(e.target)) {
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
        var idVal = parseInt(warehouseIdInput.value);
        if (!idVal) return;
        if (currentMode === "new") {
            var prevRecord = null;
            for (var i = 0; i < allWarehouses.length; i++) {
                if (allWarehouses[i].warehouse_id < idVal) prevRecord = allWarehouses[i];
                else break;
            }
            if (!prevRecord) {
                showBanner("No previous record found.", "warning");
                return;
            }
            switchMode("find", false).then(function() { loadRecord(prevRecord.warehouse_id); });
            return;
        }
        var idx = allWarehouses.findIndex(function(w) { return w.warehouse_id === idVal; });
        if (idx <= 0) {
            showBanner("No previous record found.", "warning");
        } else {
            loadRecord(allWarehouses[idx - 1].warehouse_id);
        }
    }, saveOrUpdate);
});

btnNext.addEventListener("click", function() {
    guard.run(function() {
        clearErrors();
        var idVal = parseInt(warehouseIdInput.value);
        if (!idVal) return;
        if (currentMode === "new") {
            var nextRecord = null;
            for (var i = 0; i < allWarehouses.length; i++) {
                if (allWarehouses[i].warehouse_id > idVal) { nextRecord = allWarehouses[i]; break; }
            }
            if (!nextRecord) {
                showBanner("No next record found.", "warning");
                return;
            }
            switchMode("find", false).then(function() { loadRecord(nextRecord.warehouse_id); });
            return;
        }
        var idx = allWarehouses.findIndex(function(w) { return w.warehouse_id === idVal; });
        if (idx === -1 || idx >= allWarehouses.length - 1) {
            showBanner("No next record found.", "warning");
        } else {
            loadRecord(allWarehouses[idx + 1].warehouse_id);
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
