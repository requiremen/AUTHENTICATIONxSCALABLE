# AUTHENTICATIONxSCALABLE
# 🛡️ Backend Authentication Masterclass: Node.js, Express, & MongoDB

This comprehensive guide serves as a reference manual to help you understand, build, and practice secure authentication in any future Node.js application. It explains every design choice, algorithm, database model schema, middleware, and route handler from your project.

---

## 📖 Table of Contents
1. [Core Authentication Concepts](#1-core-authentication-concepts)
2. [Database Schema & Security Hook Setup](#2-database-schema--security-hook-setup)
3. [Algorithm & Flow Explanations (with Pseudo-code)](#3-algorithm--flow-explanations-with-pseudo-code)
   - [Registration Flow & Verification](#a-registration-flow--email-verification)
   - [Login Flow (Access & Refresh Tokens)](#b-login-flow)
   - [Logout Flow](#c-logout-flow)
   - [Authentication Middleware (verifyjwt)](#d-authentication-middleware-verifyjwt)
   - [Access Token Refreshing (Silent Authentication)](#e-access-token-refreshing-silent-authentication)
   - [Forgot & Reset Password Flow](#f-forgot--reset-password-flow)
   - [Change Password Flow](#g-change-password-flow)
   - [Input Validation (express-validator)](#h-input-validation-express-validator)
4. [How to Export this Guide to PDF](#4-how-to-export-this-guide-to-pdf)


---

## 1. Core Authentication Concepts

Before writing code, you must understand the architectural building blocks of modern backend authentication.

### Key Concepts & Vocabulary

| Concept | What It Is | Why We Use It |
| :--- | :--- | :--- |
| **Password Hashing (bcrypt)** | A one-way mathematical function that converts plain text passwords into a cryptographic string of characters. | Never store raw passwords. Even if hackers breach your database, they cannot reverse bcrypt hashes. |
| **JWT (JSON Web Token)** | A compact, URL-safe container format for securely transmitting information (payload) between parties as a JSON object. Signed using a secret key. | Statelesness. The server doesn't need to keep a session store in memory to know who the user is. |
| **Access Token** | A short-lived JWT (e.g., expires in 1 day) used to authenticate API requests to protected routes. | Limits the window of damage if an attacker steals the token. |
| **Refresh Token** | A long-lived token (e.g., expires in 10 days) stored in the database, used strictly to generate new Access Tokens when they expire. | Allows users to stay logged in without prompting them for passwords daily. |
| **HTTP-Only Cookies** | A secure cookie configuration that forbids client-side scripts (JavaScript) from accessing the cookie. | Mitigates **Cross-Site Scripting (XSS)** token theft. |
| **Crypto Hashing (SHA-256)** | A fast cryptographic hash function. | Used for temporary email verification and password reset tokens instead of heavy bcrypt hashing. |

---

## 2. Database Schema & Security Hook Setup

The database acts as the source of truth for user states. Below is the structure and configuration of the `User` model, showcasing Mongoose pre-save hooks and instance methods.

```javascript
// models/user.model.js
import mongoose, { Schema } from "mongoose";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import crypto from "crypto";

const Userschema = new Schema({
    username: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: [true, "password is required"] },
    isEmailverfied: { type: Boolean, default: false },
    refreshtoken: { type: String },
    forgotpasswordtoken: { type: String },
    forgotpasswordexpiry: { type: Date },
    Emailverificationtoken: { type: String },
    Emailverificationexpiry: { type: Date }
}, { timestamps: true });

/**
 * 🔒 PRE-SAVE HOOK (Mongoose Middleware)
 * Runs automatically every time `user.save()` is called.
 * Checks if the password has been modified. If yes, hashes it.
 */
Userschema.pre("save", async function () {
    if (!this.isModified("password")) return;
    this.password = await bcrypt.hash(this.password, 10);
});

/**
 * ⚙️ INSTANCE METHODS
 * Available on every instance/document of the User model (e.g. `user.comaparePassword()`).
 */

// 1. Password Comparison
Userschema.methods.comaparePassword = async function (password) {
    return await bcrypt.compare(password, this.password);
};

// 2. Generate Access Token (Short-lived)
Userschema.methods.generateaccesstoken = function () {
    return jwt.sign(
        { _id: this._id, email: this.email, username: this.username },
        process.env.ACCESS_TOKEN_SECRET,
        { expiresIn: process.env.ACCESS_TOKEN_EXPIRY }
    );
};

// 3. Generate Refresh Token (Long-lived)
Userschema.methods.generaterefreshtoken = function () {
    return jwt.sign(
        { _id: this._id, email: this.email, username: this.username },
        process.env.REFRESH_TOKEN_SECRET,
        { expiresIn: process.env.REFRESH_TOKEN_EXPIRY }
    );
};

// 4. Generate Short-term Verification / Reset Tokens (SHA-256)
Userschema.methods.genereratetemptoken = function () {
    const unhashedtoken = crypto.randomBytes(20).toString("hex");
    const hashedtoken = crypto
        .createHash("sha256")
        .update(unhashedtoken)
        .digest("hex");
    
    const tokenexpiry = Date.now() + (20 * 60 * 1000); // 20 minutes validity
    return { unhashedtoken, hashedtoken, tokenexpiry };
};

export const User = mongoose.model("User", Userschema);
```

---

## 3. Algorithm & Flow Explanations (with Pseudo-code)

### A. Registration Flow & Email Verification

When a user registers, they are created in the database with `isEmailverified: false`. A verification email containing an unhashed verification token is dispatched, while the SHA-256 hashed version is stored in the database.

#### Pseudo-code
```text
FUNCTION registerUser(requestBody):
    1. Extract email, username, password from requestBody
    2. Check database for existing user with same email or username
    3. IF user exists:
           Return 400 ERROR ("User already exists")
    4. Create user document with isEmailverified = false
    5. Generate temp verification token (unhashed token + hashed token + expiry)
    6. Save hashed token and expiry in user document
    7. Send email to user containing URL with unhashed token
    8. Respond with 200 SUCCESS (hiding password and tokens)
END FUNCTION

FUNCTION verifyEmail(urlToken):
    1. Hash urlToken using SHA-256
    2. Query database for user with matching Emailverificationtoken AND tokenexpiry > NOW
    3. IF user not found:
           Return 400 ERROR ("Invalid or expired token")
    4. Set isEmailverified = true
    5. Clear Emailverificationtoken and Emailverificationexpiry fields
    6. Save user document
    7. Respond with 200 SUCCESS
END FUNCTION
```

---

### B. Login Flow

Authenticates the credentials, generates both tokens, stores the Refresh Token in the database, and returns the tokens via secure `httpOnly` cookies.

#### Pseudo-code
```text
FUNCTION loginUser(requestBody):
    1. Extract email, password from requestBody
    2. Query database for user by email
    3. IF user not found:
           Return 400 ERROR ("User not registered")
    4. Compare input password with hashed database password using bcrypt.compare()
    5. IF passwords do not match:
           Return 400 ERROR ("Incorrect password")
    6. Generate Access Token (JWT)
    7. Generate Refresh Token (JWT)
    8. Save Refresh Token in user database document
    9. Setup cookie options: httpOnly = true, secure = true
   10. Respond with 200 SUCCESS, setting both cookies in response headers
END FUNCTION
```

---

### C. Logout Flow

Invalidates the active session by removing the refresh token from the database and clearing both cookies.

#### Pseudo-code
```text
FUNCTION logoutUser(request):
    1. Identify authenticated user using req.user._id (populated by verifyjwt middleware)
    2. Query database and unset/delete the "refreshtoken" field on user document
    3. Clear the cookies "accesstoken" and "refreshtoken" from browser
    4. Respond with 200 SUCCESS
END FUNCTION
```

---

### D. Authentication Middleware (`verifyjwt`)

A gatekeeper middleware that checks incoming requests for a valid Access Token (checking cookies first, then authorization headers). If valid, it attaches the user document to the `request` object.

#### Pseudo-code
```text
FUNCTION verifyjwt(request, response, next):
    1. Look for token in request cookies OR in Authorization headers ("Bearer <token>")
    2. IF no token found:
           Return 401 ERROR ("Unauthorized: Please provide token")
    3. TRY:
           a. Verify token using process.env.ACCESS_TOKEN_SECRET
           b. Extract decoded payload (user ID)
           c. Query database to find user by ID (exclude password and tokens from selection)
           d. IF user not found:
                  Return 401 ERROR ("User not found")
           e. Attach user object to request: request.user = user
           f. Call next() (pass control to the next handler/middleware)
       CATCH error:
           Return 401 ERROR ("Invalid or expired token")
END FUNCTION
```

---

### E. Access Token Refreshing (Silent Authentication)

Allows the client application to obtain a new Access Token automatically using the Refresh Token without forcing the user to log in again.

```
       ┌────────────────────────┐
       │   Access Token Expired │
       └───────────┬────────────┘
                   │
                   ▼
  ┌──────────────────────────────────┐
  │ POST request to /refresh-token   │
  │ (Sends HTTP-only Refresh Token)  │
  └────────────────┬─────────────────┘
                   │
                   ▼
      ┌──────────────────────────┐
      │ Verify Refresh Token     ├─────────┐
      │ against secret key & DB? │         │
      └────────────┬─────────────┘         │
                   │ Yes                   │ No
                   ▼                       ▼
      ┌──────────────────────────┐   ┌─────────────┐
      │ Generate new Access and  │   │ Return 400/ │
      │ Refresh Token. Update DB │   │ 401 Error   │
      └────────────┬─────────────┘   └─────────────┘
                   │
                   ▼
      ┌──────────────────────────┐
      │ Send new tokens back in  │
      │ secure cookies.          │
      └──────────────────────────┘
```

#### Pseudo-code
```text
FUNCTION refreshAccessToken(request):
    1. Extract refresh token from cookies OR request body
    2. IF token not found:
           Return 400 ERROR ("Please provide refresh token")
    3. Verify token using process.env.REFRESH_TOKEN_SECRET
    4. Find user by ID in database
    5. IF user not found:
           Return 400 ERROR ("Invalid user")
    6. Compare request refresh token with stored database refresh token
    7. IF tokens do not match:
           Return 400 ERROR ("Refresh token does not match/revoked")
    8. Generate new Access Token and new Refresh Token
    9. Save new Refresh Token in database
   10. Respond with 200 SUCCESS, setting both new cookies
END FUNCTION
```

---

### F. Forgot & Reset Password Flow

Allows password recovery safely without exposing a logged-in session. It works by emailing a temporary, timed URL.

#### Pseudo-code
```text
FUNCTION forgotPassword(requestBody):
    1. Extract email from requestBody
    2. Query database for user with this email
    3. IF user not found:
           Return 400 ERROR ("Email not registered")
    4. Generate temp token (unhashed + hashed + expiry)
    5. Save hashed token and expiry in user document
    6. Send reset email containing URL with unhashed token
    7. Respond with 200 SUCCESS
END FUNCTION

FUNCTION resetPassword(urlToken, requestBody):
    1. Extract newPassword from requestBody
    2. Hash urlToken using SHA-256
    3. Query database for user with matching forgotpasswordtoken AND tokenexpiry > NOW
    4. IF user not found:
           Return 400 ERROR ("Invalid or expired reset link")
    5. Update user's password to newPassword (pre-save hook hashes it automatically)
    6. Clear forgotpasswordtoken and forgotpasswordexpiry fields
    7. Save user document
    8. Respond with 200 SUCCESS
END FUNCTION
```

---

### G. Change Password Flow

Used when the user is already logged in (`verifyjwt` protected) and wants to update their password.

#### Pseudo-code
```text
FUNCTION changePassword(request, requestBody):
    1. Extract oldPassword and newPassword from requestBody
    2. Access logged-in user from request.user (set by verifyjwt)
    3. Compare oldPassword with database password using bcrypt.compare()
    4. IF old password is incorrect:
           Return 400 ERROR ("Old password is incorrect")
    5. Set user.password = newPassword (pre-save hook hashes it automatically)
    6. Save user document
    7. Respond with 200 SUCCESS
END FUNCTION
```

---

### H. Input Validation (express-validator)

Before hitting any database or controller logic, incoming requests must be validated. Validation is split into two phases:
1. **Validation Chains**: Declaring rules for each request body field.
2. **Execution Middleware**: Standardized parsing of validation errors. Returning early if errors exist.

#### 1. Declaring Validation Chains (Example: `validators/registration-validator.js`)
We use `body()` from `express-validator` to build an array of checks:
```javascript
import { body } from "express-validator";

export const registervalidator = () => {
    return [
        body("email")
            .trim()
            .notEmpty().withMessage("pls fill the email")
            .isEmail().withMessage("write the correct format of email"),
        body("username")
            .trim()
            .notEmpty().withMessage("fill the username")
            .isLength({ min: 3 }).withMessage("name must be atleast 3 characters")
    ];
};
```

#### 2. Executing Chains & Parsing Errors (Middleware: `middleware/validate-middleware.js`)
A generic middleware that intercepts the request after validation checks run, extracts errors, formats them, and returns them to the client before executing the controller:
```javascript
import { validationResult } from "express-validator";

export const validate = (req, res, next) => {
    const errors = validationResult(req);

    if (!errors.isEmpty()) {
        return res.status(422).json({
            success: false,
            message: "Validation failed",
            errors: errors.array().map((err) => ({
                field: err.path,
                message: err.msg,
            })),
        });
    }

    next(); // Move to the actual controller if no errors
};
```

#### Pseudo-code
```text
FUNCTION validateInputRules():
    1. Define fields to check (e.g. body("email").isEmail())
    2. Collect validations in an Array
    3. Return validation Array
END FUNCTION

FUNCTION checkValidationResult(request, response, next):
    1. Extract validation errors from request using validationResult(request)
    2. IF errors are found:
           Format errors array to show field name and message
           Return 422 Unprocessable Entity with formatted errors
    3. IF no errors:
           Call next() to execute controller logic
END FUNCTION
```

---


## 4. How to Export this Guide to PDF

You can easily generate a clean, readable PDF from this markdown guide:

1. **In VS Code**:
   - Install the **Markdown PDF** extension.
   - Open this file `auth_practice_guide.md`.
   - Right-click anywhere in the file and select **Markdown PDF: Export (pdf)**.
2. **In Obsidian or Typora**:
   - Open this markdown file, go to `File` > `Export` > `PDF`.
3. **Using Browser**:
   - Open the markdown file in a viewer, press `Cmd+P` (macOS) or `Ctrl+P` (Windows), and select **Save as PDF**.
