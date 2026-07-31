var currentMode = "new";
var isEditMode = false;
var currentId = null;
var allUsers = [];
var originalPayload = null;
var guard = null;

var userIdInput = document.getElementById("user_id");
var nameInput = document.getElementById("Name_input");
var typeInput = document.getElementById("Type_input");
var emailInput = document.getElementById("Email_input");
var mobileInput = document.getElementById("Mobile_input");
var passwordInput = document.getElementById("Password_input");
var statusInput = document.getElementById("Status_input");

var saveButton = document.getElementById("save_button");
var updateButton = document.getElementById("update_button");
var btnPrev = document.getElementById("btnPrev");
var btnNext = document.getElementById("btnNext");
var btnExit = document.getElementById("btnExit");

var btnToggleFind = document.getElementById("btnToggleFind");
var btnToggleNew = document.getElementById("btnToggleNew");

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
    var idWrap = document.getElementById("user_id_wrap");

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
            userIdInput.placeholder = "";
            userIdInput.style.cursor = "default";
            if (idWrap) idWrap.classList.remove("find-mode-active");
            setFieldsDisabled(false);
            statusInput.value = "Active";
            updateFieldsReadOnlyState();
        });
    } else {
        btnToggleFind.classList.add("active");
        btnToggleNew.classList.remove("active");
        setMode("update");
        if (clearFormFlag) {
            clearForm();
            currentId = null;
            userIdInput.value = "";
        }
        userIdInput.placeholder = "";
        userIdInput.style.cursor = "pointer";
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
    nameInput.disabled = disabled;
    typeInput.disabled = disabled;
    emailInput.disabled = disabled;
    mobileInput.disabled = disabled;
    passwordInput.disabled = disabled;
    statusInput.disabled = disabled;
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
    userIdInput.value = "";
    nameInput.value = "";
    typeInput.value = "";
    emailInput.value = "";
    mobileInput.value = "";
    passwordInput.value = "";
    statusInput.value = "";
    clearErrors();
    originalPayload = null;
}

function fetchAllRecords() {
    return fetch("http://localhost:8000/users/all")
        .then(function(res) { return res.json(); })
        .then(function(data) {
            allUsers = Array.isArray(data) ? data : [];
            renderDropdownRows(allUsers);
        })
        .catch(function(e) {
            console.error("Failed to fetch records", e);
        });
}

function showDropdown() {
    if (allUsers && allUsers.length > 0) {
        dropdownPanel.classList.remove("hidden");
        dropdownSearch.value = "";
        renderDropdownRows(allUsers);
        dropdownSearch.focus();
    } else {
        fetchAllRecords().then(function() {
            dropdownPanel.classList.remove("hidden");
            dropdownSearch.value = "";
            renderDropdownRows(allUsers);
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
    list.forEach(function(r) {
        var tr = document.createElement("tr");
        tr.dataset.id = r.user_id;
        tr.innerHTML = "<td>" + r.user_id + "</td><td>" + (r.name || "") + "</td>";
        tr.addEventListener("click", function() {
            guard.run(function() { selectRow(r); }, saveOrUpdate);
        });
        dropdownBody.appendChild(tr);
    });
}

function selectRow(r) {
    clearErrors();
    loadRecord(r.user_id);
}

dropdownSearch.addEventListener("input", function() {
    var q = dropdownSearch.value.toLowerCase().trim();
    var filtered = allUsers.filter(function(r) {
        return String(r.user_id).includes(q) ||
            (r.name && r.name.toLowerCase().includes(q));
    });
    renderDropdownRows(filtered);
});

dropdownPanel.addEventListener("click", function(e) { e.stopPropagation(); });

userIdInput.addEventListener("click", function() {
    if (currentMode === "find") {
        showDropdown();
    }
});

document.addEventListener("click", function(e) {
    if (dropdownPanel && !dropdownPanel.contains(e.target) && e.target !== userIdInput && e.target !== btnToggleFind && !btnToggleFind.contains(e.target)) {
        hideDropdown();
    }
});

if (mobileInput) {
    mobileInput.addEventListener("input", function() {
        this.value = this.value.replace(/[^0-9]/g, "");
    });
}

function validate() {
    clearErrors();
    var valid = true;

    var userId = userIdInput.value.trim();
    var name = nameInput.value.trim();
    var type = typeInput.value.trim();
    var email = emailInput.value.trim();
    var mobile = mobileInput.value.trim();
    var password = passwordInput.value.trim();
    var status = statusInput.value.trim();

    if (!userId) { showFieldError(userIdInput, "User ID is required"); valid = false; }
    if (!name) { showFieldError(nameInput, "Name is required"); valid = false; }
    if (!type) { showFieldError(typeInput, "Type is required"); valid = false; }
    if (!email) {
        showFieldError(emailInput, "Email is required"); valid = false;
    } else if (!email.includes("@")) {
        showFieldError(emailInput, "Please enter a valid email address."); valid = false;
    }
    if (!mobile) {
        showFieldError(mobileInput, "Mobile No. is required"); valid = false;
    } else if (mobile.length !== 10) {
        showFieldError(mobileInput, "Mobile number must contain exactly 10 digits."); valid = false;
    }
    if (currentMode === "new" && !password) {
        showFieldError(passwordInput, "Password is required"); valid = false;
    }
    if (!status) { showFieldError(statusInput, "Status is required"); valid = false; }

    if (!valid) {
        showBanner("Validation failed.", "error");
    }
    return valid;
}

function showRequiredNotice(show) {
    var notice = document.querySelector(".required-notice");
    if (notice) notice.style.display = show ? "block" : "none";
}

function showFieldError(el, msg) {
    if (!el) return;
    el.style.borderColor = "#e53e3e";
    if (msg.toLowerCase().endsWith("is required")) {
        showRequiredNotice(true);
        return;
    }
    var err = el.parentElement.querySelector(".err-msg");
    if (!err) {
        err = document.createElement("span");
        err.className = "err-msg";
        err.style.cssText = "color:#e53e3e;font-size:0.78rem;margin-top:2px;display:block;";
        el.parentElement.appendChild(err);
    }
    err.textContent = msg;
}

function clearErrors() {
    document.querySelectorAll(".err-msg").forEach(function(e) { e.remove(); });
    document.querySelectorAll("input, select").forEach(function(el) {
        el.style.borderColor = "";
    });
    showRequiredNotice(false);
}

function getPayload() {
    return {
        user_id: userIdInput.value.trim(),
        name: nameInput.value.trim(),
        type: typeInput.value.trim(),
        email: emailInput.value.trim(),
        mobile: mobileInput.value.trim(),
        password: passwordInput.value,
        status: statusInput.value.trim()
    };
}

function hasChanges(objA, objB) {
    if (!objA || !objB) return true;
    return (
        objA.name !== objB.name ||
        objA.type !== objB.type ||
        objA.email !== objB.email ||
        objA.mobile !== objB.mobile ||
        objA.password !== objB.password ||
        objA.status !== objB.status
    );
}

function loadNextId() {
    return fetch("http://localhost:8000/users/newid")
        .then(function(res) { return res.json(); })
        .then(function(data) {
            userIdInput.value = data.user_id;
            currentId = null;
        })
        .catch(function(e) {
            console.error("Failed to load next ID", e);
        });
}

function loadRecord(userId) {
    clearErrors();
    fetch("http://localhost:8000/users/" + userId)
        .then(function(response) {
            if (!response.ok) {
                showBanner("No record found.", "warning");
                return null;
            }
            return response.json();
        })
        .then(function(record) {
            if (!record) return;
            populateForm(record);
            originalPayload = getPayload();
            currentId = record.user_id;
            return switchMode("find", false).then(function() {
                hideDropdown();
                var rows = document.querySelectorAll("#dropdownBody tr");
                rows.forEach(function(tr) { tr.classList.remove("selected-row"); });
                for (var i = 0; i < rows.length; i++) {
                    if (parseInt(rows[i].dataset.id) === record.user_id) {
                        rows[i].classList.add("selected-row");
                        break;
                    }
                }
            });
        })
        .catch(function(err) {
            console.error(err);
            showBanner("Unable to fetch record.", "error");
        });
}

function populateForm(r) {
    userIdInput.value = r.user_id;
    nameInput.value = r.name || "";
    typeInput.value = r.type || "";
    emailInput.value = r.email || "";
    mobileInput.value = r.mobile || "";
    passwordInput.value = r.password || "";
    statusInput.value = r.status == 1 ? "Active" : "Inactive";
}

function doSave(confirmFirst) {
    if (confirmFirst === undefined) confirmFirst = true;
    if (!validate()) return Promise.resolve(false);

    var step = confirmFirst ? showConfirm("Do you want to save this record?") : Promise.resolve(true);

    return step.then(function(ok) {
        if (!ok) return false;

        var payload = getPayload();
        return fetch("http://localhost:8000/users", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        })
        .then(function(res) {
            return res.json().then(function(data) {
                if (res.ok && data.success) {
                    guard.markClean();
                    showBanner("User created successfully.", "success");
                    return fetchAllRecords()
                        .then(function() { return switchMode("new"); })
                        .then(function() { return true; });
                } else {
                    var msg = data.message || "Error saving record.";
                    if (msg.indexOf("ORA-00001") !== -1) {
                        msg = "The email already exists.";
                    }
                    showBanner(msg, "error");
                    return false;
                }
            });
        })
        .catch(function() {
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

    return step.then(function(ok) {
        if (!ok) return false;

        return fetch("http://localhost:8000/users/" + currentId, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(current)
        })
        .then(function(res) {
            return res.json().then(function(data) {
                if (res.ok && data.success) {
                    guard.markClean();
                    showBanner("User updated successfully.", "success");
                    return fetchAllRecords()
                        .then(function() { return switchMode("new"); })
                        .then(function() { return true; });
                } else {
                    var msg = data.message || "Error updating record.";
                    if (msg.indexOf("ORA-00001") !== -1) {
                        msg = "The email already exists.";
                    }
                    showBanner(msg, "error");
                    return false;
                }
            });
        })
        .catch(function() {
            showBanner("Server error. Please try again.", "error");
            return false;
        });
    });
}

btnToggleFind.addEventListener("click", function() {
    if (currentMode === "find") return;
    guard.run(function() { switchMode("find"); }, saveOrUpdate);
});

btnToggleNew.addEventListener("click", function() {
    if (currentMode === "new") return;
    guard.run(function() { switchMode("new"); }, saveOrUpdate);
});

saveButton.addEventListener("click", function() { doSave(false); });
updateButton.addEventListener("click", function() { doUpdate(false); });

btnPrev.addEventListener("click", function() {
    guard.run(function() {
        clearErrors();
        var currentIdVal = userIdInput.value ? Number(userIdInput.value) : null;
        if (!currentIdVal) return;
        if (currentMode === "new") {
            var prevRecord = null;
            for (var i = 0; i < allUsers.length; i++) {
                if (Number(allUsers[i].user_id) < currentIdVal) prevRecord = allUsers[i];
                else break;
            }
            if (!prevRecord) {
                showBanner("You are already at the first user.", "warning");
                return;
            }
            switchMode("find", false).then(function() { loadRecord(prevRecord.user_id); });
            return;
        }
        if (allUsers.length === 0) {
            showBanner("You are already at the first user.", "warning");
            return;
        }
        var currentIndex = allUsers.findIndex(function(u) { return Number(u.user_id) === currentIdVal; });
        if (currentIndex <= 0) {
            showBanner("You are already at the first user.", "warning");
        } else {
            loadRecord(allUsers[currentIndex - 1].user_id);
        }
    }, saveOrUpdate);
});

btnNext.addEventListener("click", function() {
    guard.run(function() {
        clearErrors();
        var currentIdVal = userIdInput.value ? Number(userIdInput.value) : null;
        if (currentMode === "new") {
            if (!currentIdVal) return;
            var nextRecord = null;
            for (var i = 0; i < allUsers.length; i++) {
                if (Number(allUsers[i].user_id) > currentIdVal) { nextRecord = allUsers[i]; break; }
            }
            if (!nextRecord) {
                showBanner("You have reached the last available user.", "warning");
                return;
            }
            switchMode("find", false).then(function() { loadRecord(nextRecord.user_id); });
            return;
        }
        if (allUsers.length === 0) {
            showBanner("You have reached the last available user.", "warning");
            return;
        }
        if (currentIdVal === null) {
            loadRecord(allUsers[0].user_id);
            return;
        }
        var currentIndex = allUsers.findIndex(function(u) { return Number(u.user_id) === currentIdVal; });
        if (currentIndex === -1) {
            loadRecord(allUsers[0].user_id);
        } else if (currentIndex >= allUsers.length - 1) {
            showBanner("You have reached the last available user.", "warning");
        } else {
            loadRecord(allUsers[currentIndex + 1].user_id);
        }
    }, saveOrUpdate);
});

btnExit.addEventListener("click", function() {
    guard.run(function() {
        showConfirm("Are you sure you want to exit?").then(function(ok) {
            if (ok) {
                window.location.href = "/dashboard";
            }
        });
    }, saveOrUpdate);
});

function populateLovDropdowns() {
    return fetch("http://localhost:8000/users/lov/options?field=User_Type")
        .then(function(res) { return res.json(); })
        .then(function(typeOptions) {
            typeInput.innerHTML = '<option value=""></option>' + typeOptions.map(function(opt) {
                return '<option value="' + opt + '">' + opt + '</option>';
            }).join("");
            return fetch("http://localhost:8000/users/lov/options?field=Status");
        })
        .then(function(res) { return res.json(); })
        .then(function(statusOptions) {
            statusInput.innerHTML = '<option value=""></option>' + statusOptions.map(function(opt) {
                return '<option value="' + opt + '">' + opt + '</option>';
            }).join("");
        })
        .catch(function(error) {
            console.error("Error populating LOV dropdowns:", error);
        });
}

function updateFieldsReadOnlyState() {
    var isInactive = (statusInput.value === "Inactive");
    var inputs = [nameInput, emailInput, mobileInput, passwordInput];

    inputs.forEach(function(input) {
        if (isInactive) {
            input.readOnly = true;
            input.style.backgroundColor = "#d0d0d0";
        } else {
            input.readOnly = false;
            input.style.backgroundColor = "#ffffff";
        }
    });

    if (isInactive) {
        typeInput.disabled = true;
        typeInput.style.backgroundColor = "#d0d0d0";
    } else {
        typeInput.disabled = false;
        typeInput.style.backgroundColor = "#ffffff";
    }
}

window.onload = function() {
    var subheadingDiv = document.querySelector(".subheader-division");
    if (subheadingDiv) {
        var requiredNotice = document.createElement("div");
        requiredNotice.className = "required-notice";
        requiredNotice.textContent = "* Indicates a required field.";
        requiredNotice.style.display = "none";
        subheadingDiv.insertAdjacentElement("afterend", requiredNotice);
    }

    guard = createFormGuard(document.getElementById("mainForm"));

    if (userIdInput) {
        populateLovDropdowns().then(function() {
            if (statusInput) {
                statusInput.addEventListener("change", updateFieldsReadOnlyState);
            }
            switchMode("new");
            fetchAllRecords();
        });
    }
};