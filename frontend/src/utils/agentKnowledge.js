/**
 * The agent's own knowledge of SafeHer, kept in the app itself:
 * when someone asks what SafeHer is, what the project is, or what
 * features it has (in Hindi, Hinglish or English), the agent
 * answers instantly from here — no server round-trip, no model
 * wait — with the complete A-to-Z picture. The facts mirror the
 * README and the deployment audit; keep them honest and current.
 */

const ABOUT_RE = new RegExp(
  '(safe\\s?her|project|is app|ye app|yeh app|app|application|website)' +
  '[^.!?]{0,40}' +
  '(baare|bare|batao|bata do|features?|kya kya|kya hai|kya hota|samjhao|explain|detail|jankari|jaankari|बारे|बताओ|क्या|फीचर)' +
  '|(features?|facilities)[^.!?]{0,20}(batao|kya|list|sab|all)' +
  '|(batao|bolo|sunao|samjhao|tell me|explain)[^.!?]{0,40}(safe\\s?her|project|app|features?)' +
  '|a to z|poora detail|puri jankari|सब कुछ बताओ',
  'i'
);

export function isAboutQuestion(text) {
  return ABOUT_RE.test(String(text || ''));
}

const ABOUT_EN =
  'SafeHer is a women safety app made for India, built by Amartya Kushwaha, a final year B.Tech student, so that help is always one step away. ' +
  'Here is everything it can do. ' +
  'One, S O S: press and hold the S O S button and your trusted guardians get your live location, battery level, and a photo or video if you attach one. ' +
  'Two, Guest S O S works without any account, so anyone can raise an alert quickly. ' +
  'Three, Guardians: add family or friends you trust, and they receive your alerts and can follow your journeys. ' +
  'Four, Journey Share: share a live trip link with a check-in timer, and if you do not respond in time, an S O S goes out on its own. ' +
  'Five, the Safety Map shows live earthquake, flood and disaster alerts, plus incident pins reported by the community. ' +
  'Six, Safe Places shows real hospitals, police stations and pharmacies near your live location, with directions. ' +
  'Seven, Fake Call gives you a realistic incoming call to leave an uncomfortable situation. ' +
  'Eight, Voice S O S: just say madad or bachao and the alert flow starts. ' +
  'Nine, this A I agent: I can open pages, start journeys, add guardians, change the theme or language, scroll and click, all by voice, in Hindi or English. ' +
  'Ten, the Missing board lists missing women cases with sourced government figures. ' +
  'Eleven, you can report an incident, and the Schemes and Rights page lists government schemes and your legal rights. ' +
  'Twelve, the Awareness page carries live safety news and official N C R B crime statistics. ' +
  'Emergency numbers: police 1 1 2, women helpline 1 0 9 1 and 1 8 1, child helpline 1 0 9 8. ' +
  'SafeHer works in Hindi and English, in dark and light mode, and it needs an internet connection to send alerts.';

const ABOUT_HI =
  'SafeHer भारत के लिए बनाई गई एक महिला सुरक्षा ऐप है। इसे अमर्त्य कुशवाहा, एक फाइनल ईयर B.Tech छात्र, ने बनाया है, ताकि मदद हमेशा एक कदम दूर रहे। ' +
  'यह सब कुछ कर सकती है। ' +
  'एक, S O S: S O S बटन दबाकर रखने पर आपके भरोसेमंद गार्जियनों को आपकी लाइव लोकेशन, बैटरी स्तर, और फोटो या वीडियो मिलता है, अगर आप लगाएँ। ' +
  'दो, Guest S O S बिना किसी खाते के काम करता है, ताकि कोई भी जल्दी अलर्ट भेज सके। ' +
  'तीन, Guardians: अपने परिवार या दोस्तों को जोड़िए, उन्हें आपके अलर्ट मिलते हैं और वे आपकी यात्रा देख सकते हैं। ' +
  'चार, Journey Share: लाइव यात्रा लिंक शेयर कीजिए, चेक-इन टाइमर लगाइए, और समय पर जवाब न मिले तो S O S अपने आप चला जाता है। ' +
  'पाँच, Safety Map में लाइव भूकंप, बाढ़ और आपदा अलर्ट दिखते हैं, साथ में समुदाय द्वारा बताए गए घटना पिन। ' +
  'छह, Safe Places आपकी लाइव लोकेशन के पास के असली अस्पताल, पुलिस स्टेशन और दवा दुकानें दिखाता है, रास्ते के साथ। ' +
  'सात, Fake Call: एक असली जैसी आने वाली कॉल, ताकि आप किसी असहज स्थिति से निकल सकें। ' +
  'आठ, Voice S O S: बस मदद या बचाओ कहिए और अलर्ट शुरू हो जाता है। ' +
  'नौ, यह A I एजेंट: मैं आवाज़ से पेज खोल सकता हूँ, यात्रा शुरू कर सकता हूँ, गार्जियन जोड़ सकता हूँ, थीम या भाषा बदल सकता हूँ, स्क्रॉल और क्लिक कर सकता हूँ, हिंदी या अंग्रेज़ी में। ' +
  'दस, Missing बोर्ड पर लापता महिलाओं के मामले सरकारी आँकड़ों के साथ दिखते हैं। ' +
  'ग्यारह, आप घटना की रिपोर्ट कर सकते हैं, और Schemes and Rights पेज पर सरकारी योजनाएँ और आपके कानूनी अधिकार मिलते हैं। ' +
  'बारह, Awareness पेज पर लाइव सुरक्षा समाचार और आधिकारिक N C R B अपराध आँकड़े मिलते हैं। ' +
  'आपातकालीन नंबर: पुलिस 1 1 2, महिला हेल्पलाइन 1 0 9 1 और 1 8 1, बाल हेल्पलाइन 1 0 9 8। ' +
  'SafeHer हिंदी और अंग्रेज़ी में, डार्क और लाइट मोड में चलती है, और अलर्ट भेजने के लिए इंटरनेट चाहिए।';

export function aboutText(lang) {
  return lang === 'hi' ? ABOUT_HI : ABOUT_EN;
}

export default isAboutQuestion;
