/**
 * Aether Local AI Concierge Chat Engine
 * Operates client-side using keyword heuristics, classification, and templates.
 */

const PRESETS = {
  tokyo: {
    message: `### 🗼 3-Day Weekend Itinerary: Tokyo, Japan
I have drafted an immersive, culturally rich weekend plan for Tokyo:

*   **Day 1: Modern Marvels & City Lights**
    *   *10:00 AM*: Check in at **Shibuya Excel Hotel** (Lodging)
    *   *02:00 PM*: Visit **Shibuya Crossing & Hachiko Statue** (Activity)
    *   *07:00 PM*: Dining at a traditional Izakaya in **Omoide Yokocho** (Activity)
*   **Day 2: Culture & Historical Splendors**
    *   *09:00 AM*: Explore **Senso-ji Temple** in Asakusa (Activity)
    *   *01:00 PM*: Stroll through **Ueno Park & Museums** (Activity)
    *   *06:00 PM*: Tour **Akihabara Electric Town** (Activity)
*   **Day 3: Serene Gardens & Harajuku Trends**
    *   *08:00 AM*: Visit the peaceful **Meiji Jingu Shrine** (Activity)
    *   *11:00 AM*: Shopping on **Takeshita Street**, Harajuku (Activity)
    *   *04:00 PM*: Catch flight back at **Haneda Airport** (Flight)

**Suggested Packing List**: Passport, comfortable walking shoes, Japanese Yen, universal power adapter, pocket Wi-Fi.`,
    action: {
      type: "IMPORT_TRIP",
      data: {
        destination: "Tokyo, Japan",
        startDate: new Date().toISOString().split('T')[0],
        endDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        items: [
          { time: "10:00", type: "lodging", description: "Check in at Shibuya Excel Hotel" },
          { time: "14:00", type: "activity", description: "Visit Shibuya Crossing & Hachiko Statue" },
          { time: "19:00", type: "activity", description: "Dining at Omoide Yokocho" },
          { time: "09:00", type: "activity", description: "Explore Senso-ji Temple in Asakusa", day: 2 },
          { time: "13:00", type: "activity", description: "Stroll through Ueno Park", day: 2 },
          { time: "18:00", type: "activity", description: "Tour Akihabara Electric Town", day: 2 },
          { time: "08:00", type: "activity", description: "Meiji Jingu Shrine", day: 3 },
          { time: "11:00", type: "activity", description: "Shopping on Takeshita Street", day: 3 },
          { time: "16:00", type: "flight", description: "Haneda Airport Departure", day: 3 }
        ],
        packing: ["Passport", "Walking shoes", "Japanese Yen Cash", "Power adapter", "Pocket Wi-Fi"]
      }
    }
  },
  morning: {
    message: `### 🌅 Optimized Morning Routine
Here is a high-energy morning routine focused on productivity, mental clarity, and health:

*   **07:00 AM**: **Hydration & Mindfulness** (Personal) - Drink 500ml water and meditate for 10 minutes.
*   **07:30 AM**: **Quick Workout** (Personal) - 15-minute stretching or light cardio to activate body.
*   **08:00 AM**: **Healthy Breakfast & Reading** (Personal) - High-protein breakfast + read a book chapter.
*   **08:30 AM**: **Daily Planning & Inbox Zero** (Work) - Review critical tasks and align agenda.
*   **09:00 AM**: **Deep Work Block** (Work) - Start with the most challenging task first.`,
    action: {
      type: "IMPORT_TASKS",
      data: [
        { time: "07:00", name: "Hydrate & Meditate", category: "Personal" },
        { time: "07:30", name: "Stretch / Core Workout", category: "Personal" },
        { time: "08:00", name: "Healthy Breakfast & Reading", category: "Personal" },
        { time: "08:30", name: "Review Daily Tasks", category: "Work" },
        { time: "09:00", name: "Deep Work Block", category: "Urgent" }
      ]
    }
  },
  grocery: {
    message: `### 🛒 Balanced Grocery Shopping List
A curated shopping list structured by categories for efficiency:

*   **Fresh Produce**: Spinach, avocados, bananas, bell peppers, blueberries.
*   **Proteins**: Chicken breast, Greek yogurt, eggs, salmon fillets.
*   **Pantry Essentials**: Oats, olive oil, brown rice, mixed nuts.
*   **Urgent Items**: Milk, coffee beans.`,
    action: {
      type: "IMPORT_TASKS",
      data: [
        { time: "17:00", name: "Produce: Spinach, avocados, blueberries", category: "Personal" },
        { time: "17:15", name: "Proteins: Chicken, yogurt, eggs, salmon", category: "Personal" },
        { time: "17:30", name: "Pantry: Oats, olive oil, brown rice", category: "Personal" },
        { time: "17:45", name: "Urgent: Get milk & coffee beans", category: "Urgent" }
      ]
    }
  }
};

/**
 * Heuristically parses user query and outputs message response and optional trigger actions.
 * @param {string} text 
 * @returns {{message: string, action?: object}}
 */
function processUserQuery(text) {
  const query = text.toLowerCase().trim();

  // 1. Check Presets / Templates
  if (query.includes("tokyo") || query.includes("weekend trip")) {
    return PRESETS.tokyo;
  }
  if (query.includes("morning routine") || query.includes("organize morning")) {
    return PRESETS.morning;
  }
  if (query.includes("grocery") || query.includes("shopping list")) {
    return PRESETS.grocery;
  }

  // 2. Parse Dynamic Inputs

  // Intent A: Add a Trip (e.g., "trip to Paris" or "plan trip to Iceland")
  const tripRegex = /(?:trip to|travel to|plan a trip to)\s+([a-zA-Z\s,]+)/i;
  const tripMatch = query.match(tripRegex);
  if (tripMatch) {
    const destination = tripMatch[1].trim().replace(/\b\w/g, c => c.toUpperCase());
    return {
      message: `### ✈️ New Trip Drafted: ${destination}
I have prepared a new trip workspace for **${destination}**.

Would you like to import this trip to your Travel Concierge? You will be able to add flights, hotels, packing lists, and activities.`,
      action: {
        type: "IMPORT_TRIP",
        data: {
          destination: destination,
          startDate: new Date().toISOString().split('T')[0],
          endDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
          items: [
            { time: "12:00", type: "lodging", description: `Check in at ${destination} Central Hotel` },
            { time: "15:00", type: "activity", description: `Explore ${destination} downtown` }
          ],
          packing: ["Passport", "Toothbrush", "Chargers", "Comfortable Clothes"]
        }
      }
    };
  }

  // Intent B: Add a Task (e.g., "add task Buy milk", "schedule dentist at 14:00")
  // Group 1: Name, Group 2: optional time, Group 3: optional category
  // E.g., "schedule doctor appointment at 10:30" or "add task finish proposal"
  const taskRegex = /(?:add task|schedule|remind me to)\s+([a-zA-Z0-9\s]+?)(?:\s+(?:at|by)\s+(\d{1,2}:\d{2}))?$/i;
  const taskMatch = query.match(taskRegex);
  if (taskMatch) {
    const taskName = taskMatch[1].trim().replace(/\b\w/g, c => c.toUpperCase());
    const time = taskMatch[2] || "09:00";
    let category = "Personal";
    
    if (query.includes("work") || query.includes("project") || query.includes("email")) {
      category = "Work";
    } else if (query.includes("urgent") || query.includes("asap") || query.includes("important")) {
      category = "Urgent";
    } else if (query.includes("flight") || query.includes("hotel") || query.includes("pack")) {
      category = "Travel";
    }

    return {
      message: `### 📝 Task Identified
I've parsed your request and structured the following task:

*   **Task**: ${taskName}
*   **Time**: ${time}
*   **Category**: ${category}

Click below to append this to your task timeline.`,
      action: {
        type: "IMPORT_TASKS",
        data: [
          { time: time, name: taskName, category: category }
        ]
      }
    };
  }

  // Intent C: Security note context
  if (query.includes("vault") || query.includes("encrypt") || query.includes("secure note")) {
    return {
      message: `### 🔒 Vault Commands
To encrypt sensitive notes, head over to the **Security Vault** tab on the sidebar.
Once unlocked with your master passphrase, you can add encrypted notes which are scrambled using AES-GCM-256 local keys before hitting the browser storage.

*Aether does not store your passphrase or plain notes anywhere on external servers.*`
    };
  }

  // Intent D: General help or greetings
  if (query.includes("hello") || query.includes("hi") || query.includes("help") || query.includes("hey")) {
    return {
      message: `### 👋 Welcome to Aether Agent!
I am your local-first security-focused assistant. I run entirely inside your browser. 

You can ask me to:
1.  **Draft itineraries**: *"Draft a weekend trip to Tokyo"* or *"trip to Paris"*
2.  **Organize schedules**: *"Organize my morning routine"* or *"schedule doctor appointment at 10:30"*
3.  **Generate lists**: *"Generate a grocery shopping list"*

Choose one of the quick templates below, or type your own request.`
    };
  }

  // Fallback response
  return {
    message: `### 🤖 Aether Agent
I received your request: "${text}".

I'm a local-first assistant, so I've parsed this locally without any cloud LLM. I can help you automate actions.
*   To add a task, try: **"schedule [Task Name] at [Time]"**
*   To plan a trip, try: **"trip to [Destination]"**
*   Or select one of the Quick-Start templates below.`
  };
}

// Export if running in Node.js
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    processUserQuery,
    PRESETS
  };
}
