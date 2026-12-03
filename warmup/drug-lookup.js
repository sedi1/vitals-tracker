// Import the default dayjs function from the installed dayjs package for date formatting
import dayjs from 'dayjs';
// Import customParseFormat plugin from dayjs so YYYYMMDD openFDA dates parse reliably
import customParseFormat from 'dayjs/plugin/customParseFormat.js';

// Extend dayjs with customParseFormat so 'YYYYMMDD' strings parse into valid Day.js instances
dayjs.extend(customParseFormat);

// Read the drug name argument passed after `node drug-lookup.js` on the command line
const rawDrugName = process.argv.slice(2).join(' ').trim();

// Verify that the user supplied a non-empty drug name before making an API request
if (!rawDrugName) {
  // Print usage instructions to standard error output
  console.error('Usage: node drug-lookup.js <drug-name>');
  // Exit with non-zero status code 1 to indicate missing input
  process.exit(1);
}

// URL-encode the drug name so spaces or special characters do not break the query string
const encodedName = encodeURIComponent(rawDrugName);
// Build the openFDA drug labeling endpoint URL searching openfda.generic_name with limit=3
const url = `https://api.fda.gov/drug/label.json?search=openfda.generic_name:${encodedName}&limit=3`;

// Helper to format openFDA label dates (often YYYYMMDD or ISO strings) using dayjs
function formatLabelDate(rawDate) {
  // Return a fallback string when the record lacks a date field
  if (!rawDate) return 'Unknown date';
  // Match exact 8-digit YYYYMMDD dates returned by openFDA effective_time
  if (/^\d{8}$/.test(String(rawDate).trim())) {
    // Parse with customParseFormat and format as readable Month DD, YYYY
    return dayjs(String(rawDate).trim(), 'YYYYMMDD').format('MMM D, YYYY');
  }
  // Parse standard date strings with dayjs
  const parsed = dayjs(rawDate);
  // Return formatted date if valid, otherwise fall back to the raw string
  return parsed.isValid() ? parsed.format('MMM D, YYYY') : String(rawDate);
}

// Helper to extract and trim indications_and_usage to at most 90 characters
function formatIndications(indicationsField) {
  // Handle missing or empty indications_and_usage arrays/strings
  if (!indicationsField) return 'No indications listed.';
  // Extract the first string if openFDA returns an array, or coerce to string
  const text = Array.isArray(indicationsField) ? indicationsField[0] : String(indicationsField);
  // Collapse whitespace/newlines and trim leading or trailing spaces
  const cleaned = text.replace(/\s+/g, ' ').trim();
  // Return empty message if the cleaned text is empty
  if (!cleaned) return 'No indications listed.';
  // Return first 90 characters, appending ellipsis only when truncated
  return cleaned.length > 90 ? `${cleaned.slice(0, 90)}...` : cleaned;
}

// Wrap network and JSON parsing operations in try/catch for resilient error handling
try {
  // Send an HTTP GET request to the openFDA Drug Labeling API using global fetch
  const res = await fetch(url);

  // Check if openFDA responded with 404 Not Found (no matching records)
  if (res.status === 404) {
    // Print a friendly message when no matching drug labels are found
    console.log(`No openFDA drug labeling records found for generic name "${rawDrugName}".`);
    // Exit cleanly with status code 0
    process.exit(0);
  }

  // Check if any other non-OK HTTP status occurred (e.g., 429 rate limit or 500 server error)
  if (!res.ok) {
    // Throw an error with HTTP status details to be caught below
    throw new Error(`openFDA request failed with HTTP ${res.status} (${res.statusText}).`);
  }

  // Parse the JSON response body into a JavaScript object
  const payload = await res.json();
  // Safely extract the results array, defaulting to an empty array
  const results = Array.isArray(payload.results) ? payload.results : [];

  // Handle empty results array just in case openFDA returns 200 with zero matches
  if (results.length === 0) {
    // Print friendly no-match message
    console.log(`No openFDA drug labeling records found for generic name "${rawDrugName}".`);
    // Exit cleanly
    process.exit(0);
  }

  // Print a header showing which generic name was queried
  console.log(`Top ${results.length} openFDA label result(s) for generic name "${rawDrugName}":\n`);

  // Iterate over each returned drug label record
  results.forEach((item, index) => {
    // Extract the first brand name from openfda.brand_name or fall back to 'Unknown Brand'
    const brandName = item.openfda?.brand_name?.[0] ?? 'Unknown Brand';
    // Read effective_time (label date) from the top-level label record
    const formattedDate = formatLabelDate(item.effective_time);
    // Format the first 90 characters of indications_and_usage
    const indicationsSummary = formatIndications(item.indications_and_usage);

    // Print the result index and brand name
    console.log(`${index + 1}. Brand Name: ${brandName}`);
    // Print the dayjs-formatted label date
    console.log(`   Label Date: ${formattedDate}`);
    // Print the first 90 characters of indications_and_usage
    console.log(`   Indications (first 90 chars): ${indicationsSummary}\n`);
  });
} catch (err) {
  // Print a clear error message if fetch fails, JSON is invalid, or HTTP status is non-OK
  console.error(`Error looking up "${rawDrugName}": ${err.message}`);
  // Exit with error code 1
  process.exit(1);
}
