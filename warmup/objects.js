// Import writeFile and readFile promises from Node's built-in file system module
import { writeFile, readFile } from 'node:fs/promises';
// Import dirname and join from Node's built-in path module to resolve local paths cleanly
import { dirname, join } from 'node:path';
// Import fileURLToPath from Node's built-in url module to convert import.meta.url into a filesystem path
import { fileURLToPath } from 'node:url';

// Convert the ES module URL of this file into a local file path
const __filename = fileURLToPath(import.meta.url);
// Extract the directory path where objects.js lives
const __dirname = dirname(__filename);

// Define an array of 5 fictional patient objects using synthetic readings only
const patients = [
  // First synthetic patient record
  {
    // Numeric patient ID
    id: 1,
    // Fictional patient name
    name: 'Elena Vance',
    // Four-digit birth year
    birthYear: 1978,
    // Fictional condition label
    condition: 'Hypertension (synthetic)',
    // Array of blood pressure and heart rate readings
    readings: [
      // Reading 1
      { systolic: 144, diastolic: 90, heartRate: 76 },
      // Reading 2
      { systolic: 138, diastolic: 86, heartRate: 72 },
      // Reading 3
      { systolic: 141, diastolic: 88, heartRate: 74 }
    ]
  },
  // Second synthetic patient record
  {
    // Numeric patient ID
    id: 2,
    // Fictional patient name
    name: 'Marcus Sterling',
    // Four-digit birth year
    birthYear: 1985,
    // Fictional condition label
    condition: 'Baseline check (synthetic)',
    // Array of blood pressure and heart rate readings
    readings: [
      // Reading 1
      { systolic: 118, diastolic: 76, heartRate: 64 },
      // Reading 2
      { systolic: 121, diastolic: 78, heartRate: 68 }
    ]
  },
  // Third synthetic patient record
  {
    // Numeric patient ID
    id: 3,
    // Fictional patient name
    name: 'Priya Nair',
    // Four-digit birth year
    birthYear: 1966,
    // Fictional condition label
    condition: 'Borderline elevated (synthetic)',
    // Array of blood pressure and heart rate readings
    readings: [
      // Reading 1
      { systolic: 132, diastolic: 82, heartRate: 79 },
      // Reading 2
      { systolic: 146, diastolic: 92, heartRate: 84 },
      // Reading 3
      { systolic: 129, diastolic: 80, heartRate: 75 }
    ]
  },
  // Fourth synthetic patient record
  {
    // Numeric patient ID
    id: 4,
    // Fictional patient name
    name: 'Devon Brooks',
    // Four-digit birth year
    birthYear: 1992,
    // Fictional condition label
    condition: 'Athletic baseline (synthetic)',
    // Array of blood pressure and heart rate readings
    readings: [
      // Reading 1
      { systolic: 114, diastolic: 71, heartRate: 56 },
      // Reading 2
      { systolic: 116, diastolic: 73, heartRate: 58 }
    ]
  },
  // Fifth synthetic patient record
  {
    // Numeric patient ID
    id: 5,
    // Fictional patient name
    name: 'Clara Lindqvist',
    // Four-digit birth year
    birthYear: 1959,
    // Fictional condition label
    condition: 'Post-rest monitoring (synthetic)',
    // Array of blood pressure and heart rate readings
    readings: [
      // Reading 1
      { systolic: 126, diastolic: 79, heartRate: 70 },
      // Reading 2
      { systolic: 135, diastolic: 84, heartRate: 73 }
    ]
  }
];

// Keep only patients where at least one reading has systolic greater than or equal to 140
const elevatedSystolicPatients = patients.filter((patient) =>
  // Check whether any reading object has systolic >= 140 using destructuring
  patient.readings.some(({ systolic }) => systolic >= 140)
);

// Print a section heading for patients with systolic >= 140
console.log('Patients with any systolic reading >= 140:');
// Loop through matching patients and log each name and condition
elevatedSystolicPatients.forEach(({ name, condition }) => {
  // Print formatted patient summary
  console.log(`- ${name} (${condition})`);
});

// Transform each patient object into an object with name and average heart rate using destructuring
const heartRateSummaries = patients.map(({ name, readings }) => {
  // Sum all heartRate values in readings using destructuring in the reducer callback
  const sumHeartRate = readings.reduce((total, { heartRate }) => total + heartRate, 0);
  // Compute average heart rate rounded to 1 decimal place
  const avgHeartRate = Number((sumHeartRate / readings.length).toFixed(1));
  // Return new summary object
  return { name, avgHeartRate };
});

// Print a section heading for average heart rates
console.log('\nAverage heart rate per patient:');
// Loop through each summary object and log the average heart rate in bpm
heartRateSummaries.forEach(({ name, avgHeartRate }) => {
  // Print formatted heart rate average
  console.log(`- ${name}: ${avgHeartRate} bpm`);
});

// Build the path for patients.json inside the warmup directory
const outputPath = join(__dirname, 'patients.json');

// Convert the patients array to formatted JSON text and write it to patients.json
await writeFile(outputPath, JSON.stringify(patients, null, 2), 'utf8');

// Read the file contents back from patients.json as a UTF-8 string
const fileContents = await readFile(outputPath, 'utf8');

// Parse the JSON string back into a JavaScript array of objects
const reloadedPatients = JSON.parse(fileContents);

// Print confirmation showing how many synthetic patient records were parsed back
console.log(`\nPersisted and parsed ${reloadedPatients.length} synthetic patients from patients.json.`);
