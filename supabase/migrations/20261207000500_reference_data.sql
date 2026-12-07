-- Reference data needed in every environment, including production.
-- This is configuration, not fake activity: no members, listings or counts.
-- Category pathways are PROPOSALS pending sign-off by a qualified advisor
-- (signed_off_by stays null until then). Kannada and Hindi names are
-- machine-assisted drafts marked needs_review.

insert into public.categories (slug, name_en, name_kn, name_hi, description_en, sort_order) values
  ('walking-aids', 'Walking aids', 'ನಡಿಗೆ ಸಹಾಯಕ ಸಾಧನಗಳು', 'चलने में सहायक उपकरण', 'Walking sticks, crutches, walkers and rollators', 10),
  ('wheelchairs', 'Wheelchairs', 'ಗಾಲಿಕುರ್ಚಿಗಳು', 'व्हीलचेयर', 'Manual wheelchairs for adults and children', 20),
  ('seating-positioning', 'Seating and positioning', 'ಕುಳಿತುಕೊಳ್ಳುವ ಮತ್ತು ಭಂಗಿ ಸಾಧನಗಳು', 'बैठने और पोज़िशनिंग के उपकरण', 'Positioning chairs, corner seats, bolsters and wedges', 30),
  ('standing-gait', 'Standing frames and gait trainers', 'ನಿಲ್ಲುವ ಚೌಕಟ್ಟುಗಳು ಮತ್ತು ನಡಿಗೆ ತರಬೇತಿ ಸಾಧನಗಳು', 'स्टैंडिंग फ्रेम और गेट ट्रेनर', 'Standing frames, gait trainers and similar rehabilitation equipment', 40),
  ('therapy-exercise', 'Therapy and exercise', 'ಚಿಕಿತ್ಸೆ ಮತ್ತು ವ್ಯಾಯಾಮ ಸಾಧನಗಳು', 'थेरेपी और व्यायाम उपकरण', 'Exercise balls, peanut balls, mats and therapy rolls', 50),
  ('daily-living', 'Daily living aids', 'ದೈನಂದಿನ ಜೀವನ ಸಹಾಯಕಗಳು', 'दैनिक जीवन सहायक उपकरण', 'Reachers, adapted cutlery, cups and dressing aids', 60),
  ('bathroom-toileting', 'Bathroom and toileting aids', 'ಸ್ನಾನಗೃಹ ಮತ್ತು ಶೌಚ ಸಹಾಯಕಗಳು', 'स्नानघर और शौचालय सहायक उपकरण', 'Shower chairs, commode chairs and bath seats', 70),
  ('communication-aac', 'Communication aids (AAC)', 'ಸಂವಹನ ಸಹಾಯಕಗಳು (AAC)', 'संचार सहायक उपकरण (AAC)', 'Communication boards and speech devices', 80),
  ('vision-aids', 'Vision aids', 'ದೃಷ್ಟಿ ಸಹಾಯಕಗಳು', 'दृष्टि सहायक उपकरण', 'Magnifiers, white canes and large-print tools', 90),
  ('hearing-aids', 'Hearing aids', 'ಶ್ರವಣ ಸಾಧನಗಳು', 'श्रवण यंत्र', 'Hearing aids and personal amplifiers', 100),
  ('learning-play', 'Adaptive learning and play', 'ಹೊಂದಾಣಿಕೆಯ ಕಲಿಕೆ ಮತ್ತು ಆಟದ ಸಾಮಗ್ರಿಗಳು', 'अनुकूलित शिक्षण और खेल सामग्री', 'Adapted toys, switches and learning materials', 110),
  ('home-accessibility', 'Home accessibility', 'ಮನೆಯ ಪ್ರವೇಶಸೌಲಭ್ಯ ಸಾಧನಗಳು', 'घर में सुगम्यता उपकरण', 'Portable ramps, grab bars and rails', 120),
  ('orthoses-prostheses', 'Orthoses and prostheses', 'ಆರ್ಥೋಸಿಸ್ ಮತ್ತು ಕೃತಕ ಅಂಗಗಳು', 'ऑर्थोसिस और कृत्रिम अंग', 'AFOs, braces, splints and artificial limbs', 130),
  ('powered-mobility', 'Powered mobility', 'ವಿದ್ಯುತ್ ಚಾಲಿತ ಚಲನಶೀಲ ಸಾಧನಗಳು', 'बिजली से चलने वाले गतिशीलता उपकरण', 'Powered wheelchairs and scooters', 140),
  ('clinical-devices', 'Specialist clinical devices', 'ವಿಶೇಷ ವೈದ್ಯಕೀಯ ಸಾಧನಗಳು', 'विशेष चिकित्सा उपकरण', 'Oxygen, breathing, feeding and other medical devices', 150),
  ('other', 'Other or not sure', 'ಇತರೆ / ಖಚಿತವಿಲ್ಲ', 'अन्य / पक्का नहीं', 'Anything else. An admin will place it in the right category', 999);

-- 'other' deliberately has no policy row, so it falls back to REVIEW_REQUIRED.
insert into public.category_policies (category_id, pathway, safety_notes_en, handover_checklist_en)
select c.id, p.pathway::public.exchange_pathway, p.notes, p.checklist
from public.categories c
join (values
  ('walking-aids', 'DIRECT', 'Check rubber tips, height adjustment locks and brakes on rollators.',
     array['Rubber tips are present and not worn through', 'Height locks click firmly', 'Brakes hold, if it has wheels']),
  ('wheelchairs', 'REVIEW_REQUIRED', 'Fit matters: seat size, posture and brakes should be checked by a trained person.',
     array['A recorded review has passed', 'Brakes hold on a slope', 'Tyres and footrests are secure']),
  ('seating-positioning', 'REVIEW_REQUIRED', 'Positioning equipment should match the user''s size and posture needs.',
     array['A recorded review has passed', 'Straps and buckles work', 'No cracks in the frame']),
  ('standing-gait', 'REVIEW_REQUIRED', 'Standing and gait equipment needs fitting and guidance from a therapist.',
     array['A recorded review has passed', 'All adjustment points lock', 'Instructions or a therapist contact are available']),
  ('therapy-exercise', 'DIRECT', 'Check for punctures, tears and cleanliness.',
     array['No punctures or tears', 'Cleaned before handover']),
  ('daily-living', 'DIRECT', 'Check for cleanliness and broken parts.',
     array['Cleaned before handover', 'No sharp or broken parts']),
  ('bathroom-toileting', 'REVIEW_REQUIRED', 'Stability and hygiene must be checked before reuse.',
     array['A recorded review has passed', 'Legs are level and stable', 'Cleaned and disinfected']),
  ('communication-aac', 'REVIEW_REQUIRED', 'Personal data must be wiped and the setup suited to the new user.',
     array['A recorded review has passed', 'Previous user''s data has been erased']),
  ('vision-aids', 'DIRECT', 'Check lenses and handles.',
     array['Lenses are not cracked', 'Cleaned before handover']),
  ('hearing-aids', 'REFERRAL_ONLY', 'Hearing aids are individually fitted. EnableU refers these to a qualified partner.', '{}'),
  ('learning-play', 'DIRECT', 'Check for small loose parts and cleanliness.',
     array['No small loose parts for young children', 'Cleaned before handover']),
  ('home-accessibility', 'REVIEW_REQUIRED', 'Ramps and rails must suit the space and load.',
     array['A recorded review has passed', 'Load rating is known']),
  ('orthoses-prostheses', 'REFERRAL_ONLY', 'Custom-fitted devices are referred to qualified professionals.', '{}'),
  ('powered-mobility', 'REVIEW_REQUIRED', 'Batteries, controls and fit need a technical check.',
     array['A recorded review has passed', 'Battery and charger checked', 'Controls and brakes tested']),
  ('clinical-devices', 'REFERRAL_ONLY', 'Regulated or life-sustaining devices are not exchanged person to person.', '{}')
) as p(slug, pathway, notes, checklist) on p.slug = c.slug;

insert into public.localities (slug, name_en, name_kn, name_hi, zone) values
  ('jayanagar', 'Jayanagar', 'ಜಯನಗರ', 'जयनगर', 'south'),
  ('jp-nagar', 'JP Nagar', 'ಜೆ.ಪಿ. ನಗರ', 'जेपी नगर', 'south'),
  ('banashankari', 'Banashankari', 'ಬನಶಂಕರಿ', 'बनशंकरी', 'south'),
  ('basavanagudi', 'Basavanagudi', 'ಬಸವನಗುಡಿ', 'बसवनगुडी', 'south'),
  ('btm-layout', 'BTM Layout', 'ಬಿಟಿಎಂ ಲೇಔಟ್', 'बीटीएम लेआउट', 'south'),
  ('hsr-layout', 'HSR Layout', 'ಎಚ್‌ಎಸ್‌ಆರ್ ಲೇಔಟ್', 'एचएसआर लेआउट', 'south'),
  ('koramangala', 'Koramangala', 'ಕೋರಮಂಗಲ', 'कोरमंगला', 'south'),
  ('electronic-city', 'Electronic City', 'ಎಲೆಕ್ಟ್ರಾನಿಕ್ ಸಿಟಿ', 'इलेक्ट्रॉनिक सिटी', 'south'),
  ('indiranagar', 'Indiranagar', 'ಇಂದಿರಾನಗರ', 'इंदिरानगर', 'east'),
  ('whitefield', 'Whitefield', 'ವೈಟ್‌ಫೀಲ್ಡ್', 'व्हाइटफ़ील्ड', 'east'),
  ('marathahalli', 'Marathahalli', 'ಮಾರತ್ತಹಳ್ಳಿ', 'मराठाहल्ली', 'east'),
  ('bellandur', 'Bellandur', 'ಬೆಳ್ಳಂದೂರು', 'बेलंदूर', 'east'),
  ('kr-puram', 'KR Puram', 'ಕೆ.ಆರ್. ಪುರಂ', 'केआर पुरम', 'east'),
  ('hebbal', 'Hebbal', 'ಹೆಬ್ಬಾಳ', 'हेब्बल', 'north'),
  ('yelahanka', 'Yelahanka', 'ಯಲಹಂಕ', 'येलहंका', 'north'),
  ('rt-nagar', 'RT Nagar', 'ಆರ್.ಟಿ. ನಗರ', 'आरटी नगर', 'north'),
  ('malleshwaram', 'Malleshwaram', 'ಮಲ್ಲೇಶ್ವರಂ', 'मल्लेश्वरम', 'north'),
  ('rajajinagar', 'Rajajinagar', 'ರಾಜಾಜಿನಗರ', 'राजाजीनगर', 'west'),
  ('vijayanagar', 'Vijayanagar', 'ವಿಜಯನಗರ', 'विजयनगर', 'west'),
  ('kengeri', 'Kengeri', 'ಕೆಂಗೇರಿ', 'केंगेरी', 'west'),
  ('peenya', 'Peenya', 'ಪೀಣ್ಯ', 'पीन्या', 'west'),
  ('shivajinagar', 'Shivajinagar', 'ಶಿವಾಜಿನಗರ', 'शिवाजीनगर', 'central');

insert into public.feature_flags (key, enabled, description) values
  ('review_pathway_transfers', false, 'Allow REVIEW_REQUIRED items to be reserved. Turn on only when a named advisor can record reviews.'),
  ('institutional_referrals', false, 'Route REFERRAL_ONLY items to approved partner organisations.'),
  ('sms_otp', false, 'Phone sign-in by SMS. Needs DLT registration and an SMS provider.'),
  ('public_launch', false, 'Public production launch. Requires legal, safety, privacy and accessibility approval.'),
  ('resale', false, 'Future: governed affordable resale. Not part of the donation-only MVP.'),
  ('payments', false, 'Future: payments. Not part of the MVP.'),
  ('ai_listing_assist', false, 'Future: AI-assisted listing drafts, always editable, never safety advice.'),
  ('whatsapp_messaging', false, 'Future: only after a separate WhatsApp policy review.');

insert into public.app_settings (key, value, is_public, description) values
  ('weekly_listing_cap', '15', false, 'Maximum new listing submissions per 7 days, to keep admin work under 5 hours a week.'),
  ('max_pending_interests', '5', false, 'How many open "I''m interested" requests one member can have at once.'),
  ('review_promise_hours', '72', true, 'Promised time to review a submitted listing.'),
  ('confirmation_timeout_days', '7', false, 'Days to wait for both confirmations before admin follow-up.'),
  ('policy_version', '"2026-12-draft"', true, 'Version of the terms and privacy notice members agree to.'),
  ('operator_name', '"To be confirmed"', true, 'Legal operator shown on the privacy notice and terms.'),
  ('grievance_contact', '"To be confirmed"', true, 'Public contact for complaints and safety issues (a dedicated EnableU number and email).');
