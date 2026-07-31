var API = "/api/category";

var currentMode = "new";
var isEditMode = false;
var currentId = null;
var allCategories = [];
var originalPayload = null;
var guard = null;

var categoryIdInput = document.getElementById("category_id");
var categoryNameInput = document.getElementById("category_name");
var btnToggleFind = document.getElementById("btnToggleFind");
var btnToggleNew = document.getElementById("btnToggleNew");
var saveButton = document.getElementById("save_button");
var updateButton = document.getElementById("update_button");
var deleteButton = document.getElementById("delete_button");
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
    var idWrap = document.getElementById("category_id_wrap");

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
            categoryIdInput.placeholder = "";
            categoryIdInput.style.cursor = "default";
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
            categoryIdInput.value = "";
        }
        categoryIdInput.placeholder = "";
        categoryIdInput.style.cursor = "pointer";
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
    categoryNameInput.disabled = disabled;
}

function setMode(mode) {
    if (mode === "save") {
        saveButton.style.display = "inline-block";
        updateButton.style.display = "none";
        deleteButton.style.display = "none";
        isEditMode = false;
    } else {
        saveButton.style.display = "none";
        updateButton.style.display = "inline-block";
        deleteButton.style.display = currentId ? "inline-block" : "none";
        isEditMode = true;
    }
}

function loadNextId() {
    return fetch(API + "/next-id")
        .then(function(res) { return res.json(); })
        .then(function(data) {
            categoryIdInput.value = data.nextId || "";
            currentId = null;
            deleteButton.style.display = "none";
        })
        .catch(function(e) {
            console.error("Failed to load next ID", e);
        });
}

function fetchAllCategories() {
    return fetch(API)
        .then(function(res) { return res.json(); })
        .then(function(data) {
            allCategories = Array.isArray(data) ? data : [];
            renderDropdownRows(allCategories);
        })
        .catch(function(e) {
            console.error("Failed to fetch categories", e);
        });
}

function showDropdown() {
    if (allCategories && allCategories.length > 0) {
        dropdownPanel.classList.remove("hidden");
        dropdownSearch.value = "";
        renderDropdownRows(allCategories);
        dropdownSearch.focus();
    } else {
        fetchAllCategories().then(function() {
            dropdownPanel.classList.remove("hidden");
            dropdownSearch.value = "";
            renderDropdownRows(allCategories);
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
    list.forEach(function(c) {
        var tr = document.createElement("tr");
        tr.dataset.id = c.category_id;
        tr.innerHTML = "<td>" + c.category_id + "</td><td>" + (c.category_name || "") + "</td>";
        tr.addEventListener("click", function() {
            guard.run(function() { selectRow(c); }, saveOrUpdate);
        });
        dropdownBody.appendChild(tr);
    });
}

function selectRow(c) {
    clearErrors();
    loadRecord(c.category_id);
}

function loadRecord(id) {
    return fetch(API + "/" + id)
        .then(function(res) {
            if (!res.ok) throw new Error("Category not found");
            return res.json();
        })
        .then(function(c) {
            populateForm(c);
            hideDropdown();
            setFieldsDisabled(false);
            switchMode("find", false);
            deleteButton.style.display = "inline-block";
        })
        .catch(function(e) {
            showBanner(e.message, "error");
        });
}

function populateForm(c) {
    currentId = c.category_id;
    categoryIdInput.value = c.category_id;
    categoryNameInput.value = c.category_name || "";

    originalPayload = getPayload();
    if (guard) guard.markClean();
}

function clearForm() {
    categoryIdInput.value = "";
    categoryNameInput.value = "";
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
        category_name: categoryNameInput.value.trim()
    };
}

function validateForm() {
    clearErrors();
    var isValid = true;
    var payload = getPayload();

    if (!payload.category_name) {
        showFieldError(categoryNameInput, "Category Name is required");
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
                showBanner(resObj.data.message || "Failed to save category", "error");
                return false;
            }
            showBanner("Category saved successfully!", "success");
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
        showBanner("Please select a category to update", "warning");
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
                showBanner(resObj.data.message || "Failed to update category", "error");
                return false;
            }
            showBanner("Category updated successfully!", "success");
            if (guard) guard.markClean();
            loadRecord(currentId);
            return true;
        })
        .catch(function(e) {
            showBanner("Network error while updating", "error");
            return false;
        });
}

function doDelete() {
    if (!currentId) {
        showBanner("No category selected for deletion", "warning");
        return;
    }
    showConfirm("Are you sure you want to delete this category?", "Yes", "No")
        .then(function(confirmed) {
            if (!confirmed) return;
            fetch(API + "/" + currentId, {
                method: "DELETE"
            })
                .then(function(res) { return res.json(); })
                .then(function(data) {
                    showBanner(data.message || "Category deleted", "success");
                    if (guard) guard.markClean();
                    switchMode("new");
                })
                .catch(function(e) {
                    showBanner("Network error while deleting category", "error");
                });
        });
}

// ── Event Listeners ──

document.addEventListener("DOMContentLoaded", function() {
    guard = createFormGuard(document.getElementById("mainForm"));
    fetchAllCategories();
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

categoryIdInput.addEventListener("click", function() {
    if (currentMode === "find") {
        showDropdown();
    }
});

dropdownSearch.addEventListener("input", function() {
    var q = dropdownSearch.value.trim().toLowerCase();
    var filtered = allCategories.filter(function(c) {
        return (c.category_id && String(c.category_id).toLowerCase().includes(q)) ||
            (c.category_name && c.category_name.toLowerCase().includes(q));
    });
    renderDropdownRows(filtered);
});

dropdownPanel.addEventListener("click", function(e) { e.stopPropagation(); });

document.addEventListener("click", function(e) {
    if (dropdownPanel && !dropdownPanel.contains(e.target) && e.target !== categoryIdInput && e.target !== btnToggleFind && !btnToggleFind.contains(e.target)) {
        hideDropdown();
    }
});

saveButton.addEventListener("click", function() {
    doSave(true);
});

updateButton.addEventListener("click", function() {
    doUpdate(true);
});

deleteButton.addEventListener("click", function() {
    doDelete();
});

btnPrev.addEventListener("click", function() {
    guard.run(function() {
        clearErrors();
        var idVal = parseInt(categoryIdInput.value);
        if (!idVal) return;
        // In New Mode: switch to Find Mode and navigate to the record before the auto-generated ID
        if (currentMode === "new") {
            var prevRecord = null;
            for (var i = 0; i < allCategories.length; i++) {
                if (allCategories[i].category_id < idVal) prevRecord = allCategories[i];
                else break;
            }
            if (!prevRecord) {
                showBanner("No previous record found.", "warning");
                return;
            }
            switchMode("find", false).then(function() { loadRecord(prevRecord.category_id); });
            return;
        }
        var idx = allCategories.findIndex(function(c) { return c.category_id === idVal; });
        if (idx <= 0) {
            showBanner("No previous record found.", "warning");
        } else {
            loadRecord(allCategories[idx - 1].category_id);
        }
    }, saveOrUpdate);
});

btnNext.addEventListener("click", function() {
    guard.run(function() {
        clearErrors();
        var idVal = parseInt(categoryIdInput.value);
        if (!idVal) return;
        // In New Mode: switch to Find Mode and navigate to the record after the auto-generated ID
        if (currentMode === "new") {
            var nextRecord = null;
            for (var i = 0; i < allCategories.length; i++) {
                if (allCategories[i].category_id > idVal) { nextRecord = allCategories[i]; break; }
            }
            if (!nextRecord) {
                showBanner("No next record found.", "warning");
                return;
            }
            switchMode("find", false).then(function() { loadRecord(nextRecord.category_id); });
            return;
        }
        var idx = allCategories.findIndex(function(c) { return c.category_id === idVal; });
        if (idx === -1 || idx >= allCategories.length - 1) {
            showBanner("No next record found.", "warning");
        } else {
            loadRecord(allCategories[idx + 1].category_id);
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
