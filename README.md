# 🪐 Aether — Secure Personal Concierge

Aether is a **local-first, secure personal concierge** web application that runs entirely client-side in the browser. Emphasizing absolute user privacy, zero external API dependencies, and high-fidelity aesthetics, Aether secures credentials and private notes using client-side cryptography while offering an interactive suite for daily life planning, travel itineraries, and offline intelligence.

The application features a premium, responsive **glassmorphic dark-theme design** that offers the look and feel of a state-of-the-art modern desktop application.

---

## 🔒 Zero-Knowledge Security Model

Aether maintains a zero-knowledge posture. All data is processed in-memory and committed strictly to the browser's local sandbox. No data is ever transmitted to a server.

*   **Key Derivation**: Passphrases are never saved. Aether uses **PBKDF2** (Password-Based Key Derivation Function 2) with 100,000 iterations and a SHA-256 hash to derive a strong 256-bit key from the user-provided master passphrase and a unique, random salt.
*   **Symmetric Encryption**: Sensitive vault content is encrypted client-side using **AES-GCM (Galois/Counter Mode) 256-bit**. Every single record is encrypted with a newly generated random 16-byte salt and 12-byte Initialization Vector (IV).
*   **Auto-Locking**: Inactivity listeners (mouse and keyboard events) track idle time and automatically scrub derived keys, clear decrypted notes, and lock the interface after the chosen timer expires.
*   **Encrypted Portability**: Users can export their entire database into a single, encrypted backup JSON file (`aether_secure_backup.json`) and restore it on other secure browsers.

---

## 🛠️ Architecture & System Design

Aether is designed as a modular client-side SPA (Single Page Application). Below is the architecture of the application components.

```mermaid
graph TD
    classDef main fill:#1e1b4b,stroke:#6366f1,stroke-width:2px,color:#fff;
    classDef secondary fill:#0f172a,stroke:#14b8a6,stroke-width:1px,color:#94a3b8;
    classDef storage fill:#1c1917,stroke:#f59e0b,stroke-width:1.5px,color:#f59e0b;

    UI[index.html & styles.css]:::main
    App[app.js: App Controller & State Manager]:::main
    Crypto[crypto.js: Cryptography Module]:::secondary
    Chat[chat.js: Heuristic NLP Assistant]:::secondary
    LS[(Browser LocalStorage)]:::storage
    Backup[Backup & Restore Module]:::secondary

    UI <-->|DOM Events / Rendering| App
    App <-->|Derives & Encrypts / Decrypts| Crypto
    App <-->|Parses Queries / Actions| Chat
    App <-->|Sync State| LS
    App <-->|JSON Export / Import| Backup
```

---

## 🔄 Core Flowcharts & Sequences

### 1. Vault Authentication & Key Derivation

This sequence represents the derivation of the AES key and verification of the user passphrase.

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant App as app.js (Controller)
    participant Crypto as crypto.js (Web Crypto)
    participant LS as Browser LocalStorage

    User->>App: Enter Master Passphrase
    App->>LS: Retrieve Salt & Verification Test Payload
    alt First Time Setup
        LS-->>App: None Found
        App->>Crypto: Generate New Salt (16 bytes) & IV (12 bytes)
        App->>Crypto: deriveKeyFromPassphrase(Passphrase, Salt)
        Crypto-->>App: Derived AES-GCM 256-bit Key
        App->>Crypto: encryptData("AETHER_VERIFIED_SIGNATURE", Passphrase)
        Crypto-->>App: Ciphertext + Salt + IV
        App->>LS: Save setup: true, test_payload, and salt
    else Unlock Existing Vault
        LS-->>App: Returns Salt & test_payload
        App->>Crypto: deriveKeyFromPassphrase(Passphrase, Salt)
        Crypto-->>App: Derived AES-GCM 256-bit Key
        App->>Crypto: decryptData(test_payload, Passphrase)
        alt Decryption Succeeds (Text matches "AETHER_VERIFIED_SIGNATURE")
            Crypto-->>App: Success
            App->>App: Store Passphrase in memory, unlock UI
        else Decryption Fails
            Crypto-->>App: Error (Decryption failed)
            App->>User: Display "Incorrect master passphrase"
        end
    end
```

### 2. Encrypting & Saving a Secret Note

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant App as app.js
    participant Crypto as crypto.js
    participant LS as Browser LocalStorage

    User->>App: Input Note (Title, Content) & click Encrypt
    App->>Crypto: encryptData(Content, Passphrase)
    Note over Crypto: Generates unique 16B Salt & 12B IV
    Crypto->>Crypto: Derives Key using Salt
    Crypto->>Crypto: Encrypts Content using Key + IV
    Crypto-->>App: Returns { ciphertext, salt, iv }
    App->>LS: Append Encrypted Note to "aether_vault_notes" array
    App->>App: Update UI notes grid with new note (blurred state)
```

### 3. Local AI Assistant Intent Classification

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant App as app.js
    participant Chat as chat.js (NLP Classifier)

    User->>App: Type query (e.g., "trip to Tokyo" or template trigger)
    App->>Chat: processUserQuery(QueryText)
    Note over Chat: Matches keyword templates & heuristics
    alt Actionable Intent Found
        Chat-->>App: Returns { message: mdText, action: { type, data } }
        App->>App: Render response bubble & display "Import Action Card"
        User->>App: Click Import Action CTA
        App->>App: Parse structured data, save to LocalStorage, update timeline
    else General Conversational Match
        Chat-->>App: Returns { message: fallbackText }
        App->>App: Render conversational response bubble
    end
```

---

## ✨ Features Breakdown

### 1. Security Vault
- **Zero-knowledge architecture**: Password-based local AES key generation.
- **Granular Categories**: Group secrets under *Credentials*, *Secure Notes*, or *Finance*.
- **Visual Blur**: Secret contents stay blurred until explicitly clicked.
- **Custom Auto-Lock**: Automatically lock vault access after 1, 5, 15 minutes of inactivity, or choose never.

### 2. Daily Life & Task Planner
- **Chronological Timeline**: Hourly scheduling sorting from morning to night.
- **Categorized Tasks**: Tags for *Work*, *Personal*, *Travel*, and *Urgent* items.
- **SVG Completion Circle**: Real-time progress bar recalculations.
- **One-click Clean**: Sweep completed tasks off the list with "Clear Completed".

### 3. Travel & Itinerary Concierge
- **Multi-trip Workspace**: Build separate environments for different destination trips.
- **Grouped Itineraries**: Flights, lodgings, and activities chronologically sorted by date and hour.
- **Packing checklist**: Track essential items with progress bar indicators.

### 4. Heuristic AI Concierge Chat
- **Preset frameworks**: Automated guides for morning productivity routines, packing guides, and weekend destinations.
- **Context imports**: Direct integration allowing chat recommendation outputs to import into your planner or travel workspace instantly.

---

## 🚀 Quick Start & Installation

Because Web Crypto requires a **Secure Context** (HTTPS or localhost/127.0.0.1), running the index.html directly from a file URL (`file://`) will cause browser security blocks. 

Follow these steps to launch Aether locally:

### Prerequisites
- [Node.js](https://nodejs.org/) (Version 14 or higher)

### Run Locally

1.  **Clone or navigate** to the project directory:
    ```bash
    cd aether-concierge
    ```

2.  **Start the secure local server**:
    ```bash
    node serve.js
    ```
    This launches a lightweight HTTP web server running on Node's native network sockets.

3.  **Open the application**:
    Navigate to **[http://localhost:8080](http://localhost:8080)** in any modern web browser.

---

## 📂 Project Directory Structure

```
aether-concierge/
├── index.html          # HTML5 layout structure, modules, dialogs
├── styles.css          # Glassmorphism styling rules, animations, variables
├── serve.js            # Secure context local server launcher
├── crypto.test.js      # Automated cryptography validation suite
└── js/
    ├── app.js          # Main app coordinator, event binders, state storage sync
    ├── crypto.js       # PBKDF2 salt derivation, AES-GCM Web Crypto utilities
    └── chat.js         # Offline heuristic chatbot and template definitions
```

---

## 🧪 Testing Cryptography
To run the automated verification script to validate key derivation and GCM encryption/decryption:
```bash
node crypto.test.js
```
All assertions execute directly in the Node.js runtime using Node's native Web Crypto port.
