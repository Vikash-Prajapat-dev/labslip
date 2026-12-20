// The server answers in English (the API stays the same for every caller); the screens
// translate what they show. tests/unit/translations.test.ts fails when a message is missing here.
const EXACT: Record<string, string> = {
  "Cross-site request refused": "दूसरी वेबसाइट से आया अनुरोध अस्वीकार किया गया",
  "Please log in": "कृपया लॉग इन करें",
  "Your role cannot do this": "आपकी भूमिका को इसकी अनुमति नहीं है",
  "That value is already in use": "यह मान पहले से इस्तेमाल में है",
  "Not found": "नहीं मिला",
  "Something went wrong": "कुछ गड़बड़ हो गई",
  "The server could not be reached": "सर्वर से संपर्क नहीं हो पाया",
  "The request body is not valid JSON": "भेजा गया डेटा सही JSON नहीं है",
  "This is switched off in the demo": "डेमो में यह सुविधा बंद है",
  "This database was not set up as a demo": "यह डेटाबेस डेमो के रूप में नहीं बनाया गया है",
  "A chosen panel does not exist": "चुना गया पैनल मौजूद नहीं है",
  "A chosen test does not exist or is switched off": "चुनी गई जाँच मौजूद नहीं है या बंद है",
  "A chosen test does not exist": "चुनी गई जाँच मौजूद नहीं है",
  "No such patient": "ऐसा कोई मरीज़ नहीं है",
  "No order has that accession number": "इस एक्सेशन नंबर का कोई ऑर्डर नहीं है",
  "No such report version": "रिपोर्ट का ऐसा कोई संस्करण नहीं है",
  "Every test must be verified first": "पहले हर जाँच सत्यापित होनी चाहिए",
  "Already marked delivered": "पहले ही ‘दे दी गई’ दर्ज है",
  "No such test": "ऐसी कोई जाँच नहीं है",
  "This result was changed by someone else. Reload and check it.": "यह नतीजा किसी और ने बदल दिया है। पेज दोबारा लोड करके जाँचें।",
  "The sample has not been received in the lab": "सैंपल अभी लैब में प्राप्त नहीं हुआ है",
  "Nothing has changed": "कुछ भी नहीं बदला",
  "No such result": "ऐसा कोई नतीजा नहीं है",
  "This result has been corrected since. Reload and check it.": "इस नतीजे में बाद में सुधार हुआ है। पेज दोबारा लोड करके जाँचें।",
  "This result is not waiting to be verified": "यह नतीजा सत्यापन की प्रतीक्षा में नहीं है",
  "No sample has that barcode": "इस बारकोड का कोई सैंपल नहीं है",
  "Results have been entered for this sample. Correct them instead.": "इस सैंपल के नतीजे भरे जा चुके हैं। उनमें सुधार करें।",
  "Unknown sample step": "सैंपल का अज्ञात चरण",
  "You cannot deactivate yourself or drop your own admin role": "आप अपना खाता बंद नहीं कर सकते और न अपनी एडमिन भूमिका हटा सकते हैं",
  "Too many checks. Try again in a minute.": "बहुत ज़्यादा बार जाँचा गया। एक मिनट बाद कोशिश करें।",
  "No report has this code": "इस कोड की कोई रिपोर्ट नहीं है",
  "Code: up to 20 letters, digits, - or _": "कोड: 20 तक अक्षर, अंक, - या _",
  "Name is required": "नाम ज़रूरी है",
  "Lab name is required": "लैब का नाम ज़रूरी है",
  "Patient name is required": "मरीज़ का नाम ज़रूरी है",
  "Nothing to change": "बदलने के लिए कुछ नहीं है",
  "Pick at least one test": "कम से कम एक जाँच चुनें",
  "Pick at least one test or panel": "कम से कम एक जाँच या पैनल चुनें",
  "Pick one patient, or enter a new one": "कोई एक मरीज़ चुनें या नया मरीज़ दर्ज करें",
  "The file is empty": "फ़ाइल खाली है",
  "The file is larger than 1 MB": "फ़ाइल 1 MB से बड़ी है",
  "Phone number must have 10 digits": "फ़ोन नंबर 10 अंकों का होना चाहिए",
  "Password needs at least 8 characters": "पासवर्ड कम से कम 8 अक्षरों का हो",
  "Password is too long": "पासवर्ड बहुत लंबा है",
  "The picture must be under 200 KB": "तस्वीर 200 KB से छोटी हो",
  "Choose a PNG or JPEG picture": "PNG या JPEG तस्वीर चुनें",
  "Type a result": "नतीजा लिखें",
  "Confirmation is needed": "पुष्टि ज़रूरी है",
  "The patient's consent is needed": "मरीज़ की सहमति ज़रूरी है",
  "Choose a reason": "कारण चुनें",
  "Say why the result is being corrected": "बताएँ कि नतीजा क्यों सुधारा जा रहा है",
  "The upper age must be above the lower age.": "ऊपरी आयु निचली आयु से अधिक होनी चाहिए।",
  'The file is not UTF-8. In Excel, save it as "CSV UTF-8".': 'फ़ाइल UTF-8 में नहीं है। Excel में इसे "CSV UTF-8" के रूप में सेव करें।',
  "The file has no rows.": "फ़ाइल में कोई पंक्ति नहीं है।",
};

// Messages with a value in them. Applied after the exact ones, so parts of a longer line work too.
const PATTERNS: [RegExp, string][] = [
  [/Row (\d+):/g, "पंक्ति $1:"],
  [/Ranges (\d+) and (\d+) cover the same sex and age\./g, "रेंज $1 और $2 एक ही लिंग और आयु के लिए हैं।"],
  [/Range (\d+):/g, "रेंज $1:"],
  [/the ages are the wrong way round\./g, "आयु का क्रम उलटा है।"],
  [/give a limit or an expected text\./g, "कोई सीमा या अपेक्षित शब्द दें।"],
  [/limits must run critical low ≤ low ≤ high ≤ critical high\./g, "सीमाओं का क्रम: गंभीर निम्न ≤ निम्न ≤ उच्च ≤ गंभीर उच्च।"],
  [/"([^"]*)" is not an age\. Use 30d, 6m or 18y\./g, '"$1" आयु नहीं है। 30d, 6m या 18y लिखें।'],
  [/"([^"]*)" is not a number\. Type 12\.5, <0\.01 or >1000\./g, '"$1" संख्या नहीं है। 12.5, <0.01 या >1000 लिखें।'],
  [/(\w+) "([^"]*)" is not a usable number\./g, '$1 "$2" सही संख्या नहीं है।'],
  [/sex "([^"]*)" must be M, F or ANY\./g, 'लिंग "$1" की जगह M, F या ANY होना चाहिए।'],
  [/(\w+) must be one of ([\w, ]+)/g, "$1 इनमें से एक होना चाहिए: $2"],
  [/(\w+) differs from row (\d+) for ([\w-]+)\./g, "$3 के लिए $1 पंक्ति $2 से अलग है।"],
  [/Missing column\(s\): ([^.]+)\./g, "ये कॉलम नहीं हैं: $1।"],
  [/Unknown column\(s\): ([^.]+)\./g, "अज्ञात कॉलम: $1।"],
  [/The file has more than (\d+) rows\./g, "फ़ाइल में $1 से ज़्यादा पंक्तियाँ हैं।"],
  [/code is empty\./g, "कोड खाली है।"],
  [/A [\w_]+ sample cannot be marked \w+/g, "सैंपल की मौजूदा स्थिति में यह कदम संभव नहीं है"],
];

export function translateError(message: string, locale: string): string {
  if (locale !== "hi") return message;
  if (EXACT[message]) return EXACT[message];
  // Several problems can arrive as one line. Longest first, so a short one never cuts a long one.
  let text = message;
  for (const english of Object.keys(EXACT).sort((a, b) => b.length - a.length)) {
    if (english.length > 12) text = text.replaceAll(english, EXACT[english]);
  }
  for (const [pattern, hindi] of PATTERNS) text = text.replace(pattern, hindi);
  return text;
}

/** For the browser: the language the page was rendered in. */
export const inScreenLanguage = (message: string) => translateError(message, document.documentElement.lang);
