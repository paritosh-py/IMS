var PYTHON_API = window.location.protocol + "//" + window.location.hostname + ":5000";

var currentMode = "new";
var isEditMode = false;
var currentId = null;
var allRecords = [];
var allItems = [];
var allWarehouses = [];
var originalPayload = null;
var guard = null;

var adjustmentIdInput = document.getElementById("adjustment_id");
var itemIdInput = document.getElementById("item_id");
var warehouseIdInput = document.getElementById("warehouse_id");
var quantityInput = document.getElementById("quantity");
var adjustmentTypeSelect = document.getElementById("adjustment_type");
var adjustmentDateInput = document.getElementById("adjustment_date");
var reasonInput = document.getElementById("reason");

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

var itemDropdownPanel = document.getElementById("itemDropdownPanel");
var itemDropdownSearch = document.getElementById("itemDropdownSearch");
var itemDropdownBody = document.getElementById("itemDropdownBody");

var warehouseDropdownPanel = document.getElementById("warehouseDropdownPanel");
var warehouseDropdownSearch = document.getElementById("warehouseDropdownSearch");
var warehouseDropdownBody = document.getElementById("warehouseDropdownBody");

var bannerTimeout = null;
function showBanner(message, type) {
    if (type === undefined) type = "success";
    var banner = document.getElementById("notification_banner");
    if (!banner) return;

    if (bannerTimeout) clearTimeout(bannerTimeout);

    banner.textContent = message;
    banner.className = "notification-banner " + type + " show";
    banner.classList.remove("hidden");

    bannerTimeout = setTimeout(function () {
        banner.classList.remove("show");
        setTimeout(function () {
            banner.classList.add("hidden");
        }, 300);
    }, 3500);
}

function createFormGuard(formEl) {
    var dirty = false;
    var markDirty = function () { dirty = true; };
    formEl.addEventListener("input", markDirty);
    formEl.addEventListener("change", markDirty);

    return {
        isDirty: function () { return dirty; },
        markClean: function () { dirty = false; },
        markDirty: markDirty,
        run: function (action, saveFn) {
            if (!dirty) {
                action();
                return;
            }
            showThreeWayConfirm("You have unsaved changes. Do you want to save/update before continuing?")
                .then(function (choice) {
                    if (choice === "cancel") return;
                    if (choice === "yes" && typeof saveFn === "function") {
                        return Promise.resolve(saveFn()).then(function (ok) {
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
    return new Promise(function (resolve) {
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

        overlay.querySelector("#modalYesBtn").addEventListener("click", function () { close(true); });
        overlay.querySelector("#modalNoBtn").addEventListener("click", function () { close(false); });

        overlay.classList.remove("hidden");
    });
}

function showThreeWayConfirm(message, yesLabel, noLabel, cancelLabel) {
    if (yesLabel === undefined) yesLabel = "Yes";
    if (noLabel === undefined) noLabel = "No";
    if (cancelLabel === undefined) cancelLabel = "Cancel";
    return new Promise(function (resolve) {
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

        overlay.querySelector("#uwYesBtn").addEventListener("click", function () { close("yes"); });
        overlay.querySelector("#uwNoBtn").addEventListener("click", function () { close("no"); });
        overlay.querySelector("#uwCancelBtn").addEventListener("click", function () { close("cancel"); });

        overlay.classList.remove("hidden");
    });
}

function switchMode(mode, clearFormFlag) {
    if (clearFormFlag === undefined) clearFormFlag = true;
    currentMode = mode;
    var idWrap = document.getElementById("adjustment_id_wrap");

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

        return afterLoad.then(function () {
            adjustmentIdInput.placeholder = "";
            adjustmentIdInput.style.cursor = "default";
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
            adjustmentIdInput.value = "";
        }
        adjustmentIdInput.placeholder = "";
        adjustmentIdInput.style.cursor = "pointer";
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
    itemIdInput.disabled = disabled;
    warehouseIdInput.disabled = disabled;
    quantityInput.disabled = disabled;
    adjustmentTypeSelect.disabled = disabled;
    adjustmentDateInput.disabled = disabled;
    reasonInput.disabled = disabled;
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

function clearForm() {
    adjustmentIdInput.value = "";
    itemIdInput.value = "";
    warehouseIdInput.value = "";
    quantityInput.value = "";
    adjustmentTypeSelect.value = "";
    adjustmentDateInput.value = "";
    reasonInput.value = "";
    clearErrors();
    originalPayload = null;
}

function fetchAllRecords() {
    return fetch(PYTHON_API + "/adjustment/all")
        .then(function (res) { return res.json(); })
        .then(function (data) {
            allRecords = data;
            renderDropdownRows(allRecords);
        })
        .catch(function (e) {
            console.error("Failed to fetch records", e);
        });
}

function showDropdown() {
    if (allRecords && allRecords.length > 0) {
        dropdownPanel.classList.remove("hidden");
        dropdownSearch.value = "";
        renderDropdownRows(allRecords);
        dropdownSearch.focus();
    } else {
        fetchAllRecords().then(function () {
            dropdownPanel.classList.remove("hidden");
            dropdownSearch.value = "";
            renderDropdownRows(allRecords);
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
    list.forEach(function (r) {
        var tr = document.createElement("tr");
        tr.dataset.id = r.adjustment_id;
        tr.innerHTML = "<td>" + r.adjustment_id + "</td><td>" + (r.item_name || "Item ID: " + r.item_id) + "</td>";
        tr.addEventListener("click", function () {
            guard.run(function () { selectRow(r); }, saveOrUpdate);
        });
        dropdownBody.appendChild(tr);
    });
}

function selectRow(r) {
    clearErrors();
    loadRecord(r.adjustment_id);
}

dropdownSearch.addEventListener("input", function () {
    var q = dropdownSearch.value.toLowerCase().trim();
    var filtered = allRecords.filter(function (r) {
        return String(r.adjustment_id).includes(q) ||
            String(r.item_id).includes(q) ||
            (r.item_name && r.item_name.toLowerCase().includes(q));
    });
    renderDropdownRows(filtered);
});

dropdownPanel.addEventListener("click", function (e) { e.stopPropagation(); });

adjustmentIdInput.addEventListener("click", function () {
    if (currentMode === "find") {
        showDropdown();
    }
});

function fetchAdjustmentTypes() {
    return fetch(PYTHON_API + "/adjustment/lov?field=Adjustment Type")
        .then(function (res) { return res.json(); })
        .then(function (options) {
            adjustmentTypeSelect.innerHTML = '<option value="">Select Type...</option>';
            if (Array.isArray(options)) {
                options.forEach(function (opt) {
                    var option = document.createElement("option");
                    option.value = opt;
                    option.textContent = opt;
                    adjustmentTypeSelect.appendChild(option);
                });
            }
        })
        .catch(function (e) {
            console.error("Failed to fetch adjustment types from LOV", e);
        });
}

function fetchAllItems() {
    return fetch(PYTHON_API + "/adjustment/items")
        .then(function (res) { return res.json(); })
        .then(function (data) { allItems = data; })
        .catch(function (e) { console.error("Failed to fetch items", e); });
}

function fetchAllWarehouses() {
    return fetch(PYTHON_API + "/adjustment/warehouses")
        .then(function (res) { return res.json(); })
        .then(function (data) { allWarehouses = data; })
        .catch(function (e) { console.error("Failed to fetch warehouses", e); });
}

function renderItemRows(list) {
    itemDropdownBody.innerHTML = "";
    if (!list.length) {
        itemDropdownBody.innerHTML = '<tr><td colspan="2" style="text-align:center;color:#aaa;padding:14px;">No records found</td></tr>';
        return;
    }
    list.forEach(function (i) {
        var tr = document.createElement("tr");
        tr.dataset.id = i.id;
        tr.innerHTML = "<td>" + i.id + "</td><td>" + i.name + "</td>";
        tr.addEventListener("click", function () {
            itemIdInput.value = i.id + " - " + i.name;
            if (guard) guard.markDirty();
            itemDropdownPanel.classList.add("hidden");
        });
        itemDropdownBody.appendChild(tr);
    });
}

function renderWarehouseRows(list) {
    warehouseDropdownBody.innerHTML = "";
    if (!list.length) {
        warehouseDropdownBody.innerHTML = '<tr><td colspan="2" style="text-align:center;color:#aaa;padding:14px;">No records found</td></tr>';
        return;
    }
    list.forEach(function (w) {
        var tr = document.createElement("tr");
        tr.dataset.id = w.id;
        tr.innerHTML = "<td>" + w.id + "</td><td>" + w.name + "</td>";
        tr.addEventListener("click", function () {
            warehouseIdInput.value = w.id + " - " + w.name;
            if (guard) guard.markDirty();
            warehouseDropdownPanel.classList.add("hidden");
        });
        warehouseDropdownBody.appendChild(tr);
    });
}

itemIdInput.addEventListener("click", function () {
    if (!itemIdInput.disabled) {
        if (allItems && allItems.length > 0) {
            itemDropdownPanel.classList.remove("hidden");
            itemDropdownSearch.value = "";
            renderItemRows(allItems);
            itemDropdownSearch.focus();
            fetchAllItems();
        } else {
            fetchAllItems().then(function () {
                itemDropdownPanel.classList.remove("hidden");
                itemDropdownSearch.value = "";
                renderItemRows(allItems);
                itemDropdownSearch.focus();
            });
        }
    }
});

warehouseIdInput.addEventListener("click", function () {
    if (!warehouseIdInput.disabled) {
        if (allWarehouses && allWarehouses.length > 0) {
            warehouseDropdownPanel.classList.remove("hidden");
            warehouseDropdownSearch.value = "";
            renderWarehouseRows(allWarehouses);
            warehouseDropdownSearch.focus();
            fetchAllWarehouses();
        } else {
            fetchAllWarehouses().then(function () {
                warehouseDropdownPanel.classList.remove("hidden");
                warehouseDropdownSearch.value = "";
                renderWarehouseRows(allWarehouses);
                warehouseDropdownSearch.focus();
            });
        }
    }
});

itemDropdownSearch.addEventListener("input", function () {
    var q = itemDropdownSearch.value.toLowerCase().trim();
    var filtered = allItems.filter(function (i) {
        return String(i.id).includes(q) || i.name.toLowerCase().includes(q);
    });
    renderItemRows(filtered);
});

warehouseDropdownSearch.addEventListener("input", function () {
    var q = warehouseDropdownSearch.value.toLowerCase().trim();
    var filtered = allWarehouses.filter(function (w) {
        return String(w.id).includes(q) || w.name.toLowerCase().includes(q);
    });
    renderWarehouseRows(filtered);
});

document.addEventListener("click", function (e) {
    if (dropdownPanel && !dropdownPanel.contains(e.target) && e.target !== adjustmentIdInput && e.target !== btnToggleFind && !btnToggleFind.contains(e.target)) {
        hideDropdown();
    }
    if (itemDropdownPanel && !itemDropdownPanel.contains(e.target) && e.target !== itemIdInput) {
        itemDropdownPanel.classList.add("hidden");
    }
    if (warehouseDropdownPanel && !warehouseDropdownPanel.contains(e.target) && e.target !== warehouseIdInput) {
        warehouseDropdownPanel.classList.add("hidden");
    }
});

function validate() {
    clearErrors();
    var valid = true;

    var itemVal = itemIdInput.value.trim();
    var warehouseVal = warehouseIdInput.value.trim();
    var quantityVal = quantityInput.value.trim();
    var adjustmentTypeVal = adjustmentTypeSelect.value.trim();
    var adjustmentDateVal = adjustmentDateInput.value;

    if (!itemVal) { showFieldError(itemIdInput, "Item ID is required"); valid = false; }
    if (!warehouseVal) { showFieldError(warehouseIdInput, "Warehouse ID is required"); valid = false; }
    if (!quantityVal) {
        showFieldError(quantityInput, "Quantity is required"); valid = false;
    } else if (parseFloat(quantityVal) <= 0) {
        showFieldError(quantityInput, "Quantity must be greater than 0"); valid = false;
    }
    if (!adjustmentTypeVal) { showFieldError(adjustmentTypeSelect, "Adjustment Type is required"); valid = false; }
    if (!adjustmentDateVal) { showFieldError(adjustmentDateInput, "Adjustment Date is required"); valid = false; }

    if (!valid) showBanner("Validation failed.", "error");
    return valid;
}

function showRequiredNotice(show) {
    var notice = document.querySelector(".required-notice");
    if (notice) notice.style.display = show ? "block" : "none";
}

function showFieldError(el, msg) {
    el.style.borderColor = "#e53e3e";
    if (msg.toLowerCase().endsWith("is required")) {
        showRequiredNotice(true);
        return;
    }
    var err = el.parentElement.querySelector(".err-msg");
    if (!err) {
        err = document.createElement("span");
        err.className = "err-msg";
        el.parentElement.appendChild(err);
    }
    err.textContent = msg;
}

function clearErrors() {
    document.querySelectorAll(".err-msg").forEach(function (e) { e.remove(); });
    document.querySelectorAll("input, select, textarea").forEach(function (el) { el.style.borderColor = ""; });
    showRequiredNotice(false);
}

function parseId(val) {
    if (!val) return "";
    var parts = val.split(" - ");
    return parts[0].trim();
}

function getPayload() {
    return {
        adjustment_id: adjustmentIdInput.value.trim(),
        item_id: parseId(itemIdInput.value),
        warehouse_id: parseId(warehouseIdInput.value),
        quantity: quantityInput.value.trim(),
        adjustment_type: adjustmentTypeSelect.value.trim(),
        adjustment_date: adjustmentDateInput.value,
        reason: reasonInput.value.trim()
    };
}

function hasChanges(objA, objB) {
    if (!objA || !objB) return true;
    return (
        String(objA.item_id) !== String(objB.item_id) ||
        String(objA.warehouse_id) !== String(objB.warehouse_id) ||
        String(objA.quantity) !== String(objB.quantity) ||
        String(objA.adjustment_type).toLowerCase() !== String(objB.adjustment_type).toLowerCase() ||
        objA.adjustment_date !== objB.adjustment_date ||
        objA.reason !== objB.reason
    );
}

function loadNextId() {
    return fetch(PYTHON_API + "/adjustment/newid")
        .then(function (res) { return res.json(); })
        .then(function (data) {
            adjustmentIdInput.value = data.adjustment_id;
            currentId = null;
            var today = new Date().toISOString().split("T")[0];
            adjustmentDateInput.value = today;
        })
        .catch(function (e) {
            console.error("Failed to load next ID", e);
        });
}

function loadRecord(adjustmentId) {
    clearErrors();
    fetch(PYTHON_API + "/adjustment/" + adjustmentId)
        .then(function (response) {
            if (!response.ok) {
                showBanner("No record found.", "warning");
                return null;
            }
            return response.json();
        })
        .then(function (record) {
            if (!record) return;
            populateForm(record);
            originalPayload = getPayload();
            currentId = record.adjustment_id;
            return switchMode("find", false).then(function () {
                hideDropdown();
                var rows = document.querySelectorAll("#dropdownBody tr");
                rows.forEach(function (tr) { tr.classList.remove("selected-row"); });
                for (var i = 0; i < rows.length; i++) {
                    if (parseInt(rows[i].dataset.id) === record.adjustment_id) {
                        rows[i].classList.add("selected-row");
                        break;
                    }
                }
            });
        })
        .catch(function (err) {
            console.error(err);
            showBanner("Unable to fetch record.", "error");
        });
}

function populateForm(r) {
    adjustmentIdInput.value = r.adjustment_id;

    var item = allItems.find(function (i) { return String(i.id) === String(r.item_id); });
    itemIdInput.value = item ? item.id + " - " + item.name : r.item_id || "";

    var warehouse = allWarehouses.find(function (w) { return String(w.id) === String(r.warehouse_id); });
    warehouseIdInput.value = warehouse ? warehouse.id + " - " + warehouse.name : r.warehouse_id || "";

    quantityInput.value = r.quantity != null ? r.quantity : "";

    var typeVal = (r.adjustment_type || "").trim();
    if (typeVal) {
        var options = adjustmentTypeSelect.options;
        for (var i = 0; i < options.length; i++) {
            if (options[i].value.toLowerCase() === typeVal.toLowerCase()) {
                adjustmentTypeSelect.selectedIndex = i;
                break;
            }
        }
    } else {
        adjustmentTypeSelect.value = "";
    }

    adjustmentDateInput.value = r.adjustment_date || "";
    reasonInput.value = r.reason || "";
}

function doSave(confirmFirst) {
    if (confirmFirst === undefined) confirmFirst = true;
    if (!validate()) return Promise.resolve(false);

    var step = confirmFirst ? showConfirm("Do you want to save this record?") : Promise.resolve(true);

    return step.then(function (ok) {
        if (!ok) return false;

        return fetch(PYTHON_API + "/adjustment/", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(getPayload())
        })
            .then(function (res) {
                return res.json().then(function (data) {
                    if (res.ok && data.success) {
                        guard.markClean();
                        showBanner("Stock adjustment created successfully.", "success");
                        return fetchAllRecords()
                            .then(function () { return switchMode("new"); })
                            .then(function () { return true; });
                    }
                    showBanner(data.message || "Error saving record.", "error");
                    return false;
                });
            })
            .catch(function () {
                showBanner("Server error. Please try again.", "error");
                return false;
            });
    });
}

function doUpdate(confirmFirst) {
    if (confirmFirst === undefined) confirmFirst = true;
    if (!validate()) return Promise.resolve(false);

    var current = getPayload();
    if (originalPayload && !hasChanges(current, originalPayload)) {
        showBanner("No changes were made.", "warning");
        return Promise.resolve(false);
    }

    var step = confirmFirst ? showConfirm("Do you want to update this record?") : Promise.resolve(true);

    return step.then(function (ok) {
        if (!ok) return false;

        return fetch(PYTHON_API + "/adjustment/" + currentId, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(current)
        })
            .then(function (res) {
                return res.json().then(function (data) {
                    if (res.ok && data.success) {
                        guard.markClean();
                        showBanner("Stock adjustment updated successfully.", "success");
                        return fetchAllRecords()
                            .then(function () { return switchMode("new"); })
                            .then(function () { return true; });
                    }
                    showBanner(data.message || "Error updating record.", "error");
                    return false;
                });
            })
            .catch(function () {
                showBanner("Server error. Please try again.", "error");
                return false;
            });
    });
}

btnToggleFind.addEventListener("click", function () {
    if (currentMode === "find") return;
    guard.run(function () { switchMode("find"); }, saveOrUpdate);
});

btnToggleNew.addEventListener("click", function () {
    if (currentMode === "new") return;
    guard.run(function () { switchMode("new"); }, saveOrUpdate);
});

saveButton.addEventListener("click", function () { doSave(false); });
updateButton.addEventListener("click", function () { doUpdate(false); });

btnPrev.addEventListener("click", function () {
    guard.run(function () {
        var id = parseInt(adjustmentIdInput.value);
        if (!id) return;
        clearErrors();
        if (currentMode === "new") {
            var prevRecord = null;
            for (var i = 0; i < allRecords.length; i++) {
                if (allRecords[i].adjustment_id < id) prevRecord = allRecords[i];
                else break;
            }
            if (!prevRecord) {
                showBanner("No previous record found.", "warning");
                return;
            }
            switchMode("find", false).then(function () { loadRecord(prevRecord.adjustment_id); });
            return;
        }
        var idx = allRecords.findIndex(function (r) { return r.adjustment_id === id; });
        if (idx <= 0) {
            showBanner("No previous record found.", "warning");
        } else {
            loadRecord(allRecords[idx - 1].adjustment_id);
        }
    }, saveOrUpdate);
});

btnNext.addEventListener("click", function () {
    guard.run(function () {
        var id = parseInt(adjustmentIdInput.value);
        if (!id) return;
        clearErrors();
        if (currentMode === "new") {
            var nextRecord = null;
            for (var i = 0; i < allRecords.length; i++) {
                if (allRecords[i].adjustment_id > id) { nextRecord = allRecords[i]; break; }
            }
            if (!nextRecord) {
                showBanner("No next record found.", "warning");
                return;
            }
            switchMode("find", false).then(function () { loadRecord(nextRecord.adjustment_id); });
            return;
        }
        var idx = allRecords.findIndex(function (r) { return r.adjustment_id === id; });
        if (idx === -1 || idx >= allRecords.length - 1) {
            showBanner("No next record found.", "warning");
        } else {
            loadRecord(allRecords[idx + 1].adjustment_id);
        }
    }, saveOrUpdate);
});

btnExit.addEventListener("click", function () {
    guard.run(function () {
        showConfirm("Are you sure you want to exit?").then(function (ok) {
            if (ok) window.location.href = "/dashboard";
        });
    }, saveOrUpdate);
});

document.addEventListener("DOMContentLoaded", function () {
    var subheadingDiv = document.querySelector(".subheader-division");
    if (subheadingDiv) {
        var requiredNotice = document.createElement("div");
        requiredNotice.className = "required-notice";
        requiredNotice.textContent = "* Indicates a required field.";
        requiredNotice.style.display = "none";
        subheadingDiv.insertAdjacentElement("afterend", requiredNotice);
    }

    guard = createFormGuard(document.getElementById("mainForm"));

    Promise.all([
        fetchAdjustmentTypes(),
        fetchAllItems(),
        fetchAllWarehouses(),
        fetchAllRecords()
    ]).then(function () {
        return switchMode("new");
    });
});
