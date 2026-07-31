// controllers/supplierController.js — Oracle FreeSQL 23ai
var db = require("../config/db");
var cache = require("../utils/cache");

function getAllSuppliers(req, res) {
    var cached = cache.get("suppliers");
    if (cached) {
        return res.json(cached);
    }

    db.execute(
        "SELECT SUPPLIER_ID, SUPPLIER_NAME, CONTACT_PERSON, MOBILE_NO, EMAIL, ADDRESS FROM SUPPLIER_MASTER ORDER BY SUPPLIER_ID ASC"
    )
        .then(function(result) {
            var rows = result.rows.map(function(r) {
                return {
                    supplier_id: r.SUPPLIER_ID,
                    supplier_name: r.SUPPLIER_NAME,
                    contact_person: r.CONTACT_PERSON,
                    mobile_no: r.MOBILE_NO,
                    email: r.EMAIL,
                    address: r.ADDRESS
                };
            });
            cache.set("suppliers", rows);
            res.json(rows);
        })
        .catch(function(err) {
            res.status(500).json({ message: "Database error", error: err.message });
        });
}

function getNextId(req, res) {
    db.execute("SELECT NVL(MAX(SUPPLIER_ID), 0) + 1 AS NEXT_ID FROM SUPPLIER_MASTER")
        .then(function(result) {
            res.json({ nextId: result.rows[0].NEXT_ID });
        })
        .catch(function(err) {
            res.status(500).json({ message: "Database error", error: err.message });
        });
}

function getSupplierById(req, res) {
    var id = req.params.id;
    db.execute(
        "SELECT SUPPLIER_ID, SUPPLIER_NAME, CONTACT_PERSON, MOBILE_NO, EMAIL, ADDRESS FROM SUPPLIER_MASTER WHERE SUPPLIER_ID = :id",
        [id]
    )
        .then(function(result) {
            if (!result.rows.length) return res.status(404).json({ message: "Supplier not found" });
            var r = result.rows[0];
            res.json({
                supplier_id: r.SUPPLIER_ID,
                supplier_name: r.SUPPLIER_NAME,
                contact_person: r.CONTACT_PERSON,
                mobile_no: r.MOBILE_NO,
                email: r.EMAIL,
                address: r.ADDRESS
            });
        })
        .catch(function(err) {
            res.status(500).json({ message: "Database error", error: err.message });
        });
}

function getPreviousSupplier(req, res) {
    var id = req.params.id;
    db.execute(
        "SELECT SUPPLIER_ID, SUPPLIER_NAME, CONTACT_PERSON, MOBILE_NO, EMAIL, ADDRESS FROM SUPPLIER_MASTER WHERE SUPPLIER_ID = (SELECT MAX(SUPPLIER_ID) FROM SUPPLIER_MASTER WHERE SUPPLIER_ID < :id)",
        [id]
    )
        .then(function(result) {
            if (!result.rows.length) return res.status(404).json({ message: "No previous supplier" });
            var r = result.rows[0];
            res.json({
                supplier_id: r.SUPPLIER_ID,
                supplier_name: r.SUPPLIER_NAME,
                contact_person: r.CONTACT_PERSON,
                mobile_no: r.MOBILE_NO,
                email: r.EMAIL,
                address: r.ADDRESS
            });
        })
        .catch(function(err) {
            res.status(500).json({ message: "Database error", error: err.message });
        });
}

function getNextSupplier(req, res) {
    var id = req.params.id;
    db.execute(
        "SELECT SUPPLIER_ID, SUPPLIER_NAME, CONTACT_PERSON, MOBILE_NO, EMAIL, ADDRESS FROM SUPPLIER_MASTER WHERE SUPPLIER_ID = (SELECT MIN(SUPPLIER_ID) FROM SUPPLIER_MASTER WHERE SUPPLIER_ID > :id)",
        [id]
    )
        .then(function(result) {
            if (!result.rows.length) return res.status(404).json({ message: "No next supplier" });
            var r = result.rows[0];
            res.json({
                supplier_id: r.SUPPLIER_ID,
                supplier_name: r.SUPPLIER_NAME,
                contact_person: r.CONTACT_PERSON,
                mobile_no: r.MOBILE_NO,
                email: r.EMAIL,
                address: r.ADDRESS
            });
        })
        .catch(function(err) {
            res.status(500).json({ message: "Database error", error: err.message });
        });
}

function createSupplier(req, res) {
    var body = req.body || {};
    var supplier_name = body.supplier_name;
    var contact_person = body.contact_person;
    var mobile_no = body.mobile_no;
    var email = body.email;
    var address = body.address;

    if (!supplier_name || !contact_person || !mobile_no || !email || !address) {
        return res.status(400).json({ message: "All fields are required" });
    }

    function norm(s) { return s ? s.trim().replace(/\s+/g, " ") : ""; }
    var sName = norm(supplier_name);
    var sCont = norm(contact_person);
    var sAddr = norm(address);
    var sEmail = email.trim();
    var sMobile = mobile_no.trim();

    db.execute("SELECT 1 FROM SUPPLIER_MASTER WHERE UPPER(EMAIL) = UPPER(:email)", [sEmail])
        .then(function(dupEmail) {
            if (dupEmail.rows.length) {
                var err = new Error("Email already exists.");
                err.status = 409;
                throw err;
            }
            return db.execute("SELECT 1 FROM SUPPLIER_MASTER WHERE MOBILE_NO = :mobile_no", [sMobile]);
        })
        .then(function(dupMobile) {
            if (dupMobile.rows.length) {
                var err = new Error("Mobile number already exists.");
                err.status = 409;
                throw err;
            }
            return db.execute("SELECT NVL(MAX(SUPPLIER_ID), 0) + 1 AS NEXT_ID FROM SUPPLIER_MASTER");
        })
        .then(function(idRes) {
            var newId = idRes.rows[0].NEXT_ID;
            return db.execute(
                "INSERT INTO SUPPLIER_MASTER (SUPPLIER_ID, SUPPLIER_NAME, CONTACT_PERSON, MOBILE_NO, EMAIL, ADDRESS) VALUES (:id, :supplier_name, :contact_person, :mobile_no, :email, :address)",
                { id: newId, supplier_name: sName, contact_person: sCont, mobile_no: sMobile, email: sEmail, address: sAddr }
            ).then(function() {
                return newId;
            });
        })
        .then(function(newId) {
            cache.clear("suppliers");
            res.status(201).json({ message: "Supplier created successfully", supplier_id: newId });
        })
        .catch(function(err) {
            if (err.status === 409) {
                return res.status(409).json({ message: err.message });
            }
            res.status(500).json({ message: "Database error", error: err.message });
        });
}

function updateSupplier(req, res) {
    var id = req.params.id;
    var body = req.body || {};
    var supplier_name = body.supplier_name;
    var contact_person = body.contact_person;
    var mobile_no = body.mobile_no;
    var email = body.email;
    var address = body.address;

    if (!supplier_name || !contact_person || !mobile_no || !email || !address) {
        return res.status(400).json({ message: "All fields are required" });
    }

    function norm(s) { return s ? s.trim().replace(/\s+/g, " ") : ""; }
    var sName = norm(supplier_name);
    var sCont = norm(contact_person);
    var sAddr = norm(address);
    var sEmail = email.trim();
    var sMobile = mobile_no.trim();

    db.execute("SELECT 1 FROM SUPPLIER_MASTER WHERE UPPER(EMAIL) = UPPER(:email) AND SUPPLIER_ID != :id", { email: sEmail, id: id })
        .then(function(dupEmail) {
            if (dupEmail.rows.length) {
                var err = new Error("Email already exists.");
                err.status = 409;
                throw err;
            }
            return db.execute("SELECT 1 FROM SUPPLIER_MASTER WHERE MOBILE_NO = :mobile_no AND SUPPLIER_ID != :id", { mobile_no: sMobile, id: id });
        })
        .then(function(dupMobile) {
            if (dupMobile.rows.length) {
                var err = new Error("Mobile number already exists.");
                err.status = 409;
                throw err;
            }
            return db.execute(
                "UPDATE SUPPLIER_MASTER SET SUPPLIER_NAME = :supplier_name, CONTACT_PERSON = :contact_person, MOBILE_NO = :mobile_no, EMAIL = :email, ADDRESS = :address WHERE SUPPLIER_ID = :id",
                { supplier_name: sName, contact_person: sCont, mobile_no: sMobile, email: sEmail, address: sAddr, id: id }
            );
        })
        .then(function(result) {
            if (result.rowsAffected === 0) return res.status(404).json({ message: "Supplier not found" });
            cache.clear("suppliers");
            res.json({ message: "Supplier updated successfully" });
        })
        .catch(function(err) {
            if (err.status === 409) {
                return res.status(409).json({ message: err.message });
            }
            res.status(500).json({ message: "Database error", error: err.message });
        });
}

module.exports = {
    getAllSuppliers: getAllSuppliers,
    getNextId: getNextId,
    getSupplierById: getSupplierById,
    getPreviousSupplier: getPreviousSupplier,
    getNextSupplier: getNextSupplier,
    createSupplier: createSupplier,
    updateSupplier: updateSupplier
};
