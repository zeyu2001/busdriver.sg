"""Who speaks. Every person is a mix of Kokoro voices plus a pitch, a pace, a mouth size and an accent.

voice  weights of Kokoro voices (zf/zm Mandarin, hf/hm Hindi, ef/em Spanish, if/im Italian, pm Portuguese, bf/bm British, af/am American)
f0     middle pitch in Hz        range  semitones per tone level (1.4 calm .. 2.4 lively)
syl    seconds per plain syllable    form  formant shift: >1 smaller/younger, <1 bigger/older
broad  0 newsreader, 1 everyday, 2 coffee shop        group  small habits of a community, see singlish.accent
"""
PEOPLE = {
    # control and the two "machine" voices
    'mei': dict(voice={'zf_xiaoni': .45, 'bf_emma': .3, 'af_bella': .25}, f0=205, range=1.9, syl=.188, form=.98, broad=1, group='chinese', radio=True),
    'announcer': dict(voice={'bf_emma': .5, 'zf_xiaoxiao': .25, 'af_heart': .25}, f0=200, range=1.35, syl=.205, broad=0, rule=.7, pause=1.3),
    'dj': dict(voice={'am_puck': .45, 'zm_yunxi': .3, 'bm_fable': .25}, f0=138, range=2.3, syl=.182, broad=1, group='chinese'),
    'police': dict(voice={'zm_yunyang': .45, 'bm_george': .3, 'am_michael': .25}, f0=116, range=1.4, syl=.19, broad=1, group='chinese'),
    # uncles and aunties
    'uncle_lim': dict(voice={'zm_yunjian': .65, 'am_onyx': .35}, f0=114, range=1.9, syl=.19, form=.965, broad=2, group='chinese'),
    'uncle_tan': dict(voice={'zm_yunxi': .35, 'bm_lewis': .3, 'zm_yunjian': .35}, f0=128, range=2.1, syl=.178, broad=2, group='chinese'),
    'uncle_taxi': dict(voice={'zm_yunyang': .55, 'am_adam': .45}, f0=134, range=2.1, syl=.18, broad=2, group='chinese'),
    'uncle_kopi': dict(voice={'zm_yunjian': .5, 'am_santa': .5}, f0=148, range=2.2, syl=.172, form=.98, broad=2, group='chinese'),
    'auntie_ong': dict(voice={'zf_xiaobei': .6, 'af_kore': .4}, f0=224, range=2.3, syl=.175, broad=2, group='chinese'),
    'auntie_goh': dict(voice={'zf_xiaoni': .45, 'bf_isabella': .3, 'af_alloy': .25}, f0=190, range=1.9, syl=.19, form=.96, broad=2, group='chinese'),
    'pakcik': dict(voice={'em_alex': .45, 'im_nicola': .3, 'am_onyx': .25}, f0=112, range=1.6, syl=.2, form=.97, broad=2, group='malay'),
    'makcik': dict(voice={'ef_dora': .5, 'if_sara': .3, 'af_sarah': .2}, f0=202, range=2.0, syl=.188, form=.98, broad=2, group='malay'),
    'anneh': dict(voice={'hm_omega': .6, 'am_michael': .4}, f0=130, range=2.2, syl=.176, broad=2, group='indian'),
    'akka': dict(voice={'hf_alpha': .55, 'hf_beta': .2, 'bf_emma': .25}, f0=214, range=2.1, syl=.174, broad=1, group='indian'),
    # younger people
    'student_m': dict(voice={'zm_yunxia': .3, 'am_puck': .35, 'am_echo': .35}, f0=150, range=1.7, syl=.175, form=1.03, broad=1, group='chinese'),
    'student_f': dict(voice={'zf_xiaoyi': .45, 'af_heart': .35, 'af_jessica': .2}, f0=242, range=1.9, syl=.176, form=1.03, broad=1, group='chinese'),
    'nsf_wei': dict(voice={'zm_yunxi': .5, 'am_fenrir': .3, 'am_eric': .2}, f0=126, range=1.5, syl=.19, broad=1, group='chinese'),
    'nsf_faiz': dict(voice={'em_alex': .4, 'am_liam': .35, 'pm_alex': .25}, f0=138, range=1.7, syl=.178, broad=1, group='malay'),
    'rider': dict(voice={'pm_alex': .45, 'am_fenrir': .3, 'im_nicola': .25}, f0=144, range=1.9, syl=.168, broad=1, group='malay'),
    'office_m': dict(voice={'bm_fable': .35, 'pm_alex': .35, 'am_michael': .3}, f0=122, range=1.6, syl=.178, broad=1, group='eurasian'),
    'office_f': dict(voice={'zf_xiaoxiao': .4, 'bf_alice': .3, 'af_nova': .3}, f0=212, range=1.8, syl=.18, broad=1, group='chinese'),
    'ahboy': dict(voice={'zm_yunxia': .5, 'jf_nezumi': .25, 'af_sky': .25}, f0=300, range=2.2, syl=.18, form=1.16, broad=1, group='chinese'),
    # visitors keep their own accents
    'tourist_us': dict(voice={'af_bella': .6, 'af_nova': .4}, lang='us'),
    'tourist_uk': dict(voice={'bm_george': .7, 'bm_daniel': .3}, lang='gb', speed=1.05),
    'tourist_au': dict(voice={'bm_lewis': .45, 'am_fenrir': .55}, lang='au', speed=1.05, pitch=1.08),
}

# The cast of the game. Everybody speaks through Google Gemini (gemini.py): a voice designed from the description behind each line; 'who' stands where the description goes along with every line.
VOICES = {
    'mei': dict(google='voice_de63310b-3f5f-4702-b5f5-94c55eac0b3f', radio=True),  # A no-nonsense Singaporean auntie, late 50s, strong Singlish accent, talking quickly over a radio.
    'auntie_ong': dict(google='voice_4b386827-baa3-42ca-a4af-b0aebdcd5b6e'),  # A Singaporean Chinese housewife in her 50s with a natural Singlish accent, a little tired.
    'auntie_goh': dict(google='voice_931f82ee-db48-4401-ad7b-2b39d453e21f'),  # A warm Malay auntie from Singapore, early 60s, soft and smiling, with a strong Malay accent.
    'makcik': dict(google='Vindemiatrix', who='A Malay Singaporean makcik in her 60s speaking everyday Singapore English with a clear Malay accent. Gentle, grandmotherly, unhurried, smiling.'),
    'akka': dict(google='voice_e39f7f30-f9bd-4975-be3a-b10efc7c7d71'),  # A Tamil Singaporean auntie in her 50s, loud and funny, with a strong Singaporean Indian accent.
    'anneh': dict(google='voice_973e8257-e24d-42aa-9147-ac3c01fbec14'),  # A Singaporean Tamil man in his 40s, quick and joking, Singlish accent.
    'pakcik': dict(google='voice_966ed871-6667-4032-9e01-61e59a5ae506'),  # A friendly Malay taxi driver from Singapore in his 60s with a Malay accent, slow and smiling.
    'office_f': dict(google='voice_dceec3b7-e4c7-4619-95b9-ffc99bd9f3ff'),  # A young Singaporean Chinese woman in her 20s with a strong Singlish accent, dry and quick.
    'announcer': dict(google='voice_a4ad18be-e1a5-4c10-a613-b726ded1f4e2'),  # A warm Singaporean radio presenter, woman, clear diction, local accent.
    'tourist_us': dict(google='en-us-assistant-9'), 'tourist_uk': dict(google='en-gb-assistant-8'), 'tourist_au': dict(google='en-au-concierge-1'),  # Google's library
    'uncle_tan': dict(google='voice_fd114056-9d26-4394-8b20-10dfaa1b1837'),  # A no-nonsense Singaporean uncle, early 60s, strong Singlish accent, talking quickly.
    'uncle_taxi': dict(google='voice_f6967494-8fb3-4b5d-80ed-2f11d9783f82'),  # A Singaporean taxi driver, man, late 50s, with a thick Singlish accent, complaining.
    'uncle_lim': dict(google='voice_6125324f-480d-40bd-b360-55b771ce0768'),  # A grumpy old Singaporean Chinese uncle, 70, with a heavy Singlish accent, slow and dry.
    'uncle_kopi': dict(google='voice_744ecfb6-edaa-456e-b385-e3f822909de9'),  # A Singaporean kopi stall uncle in his 50s, loud, with a heavy Singlish accent.
    'dj': dict(google='voice_1ee990b9-68c6-4746-b06e-0dc4eba25e4a'),  # A cheerful Singaporean man in his 30s with a strong Singlish accent, lively, like a radio host.
    'police': dict(google='voice_978549f1-8cf4-4918-beb1-77e718052227'),  # A stern Singaporean Chinese man in his 40s with a strong Singlish accent, firm and loud.
    'student_m': dict(google='voice_f827b3db-e262-45e3-8a6d-9b48802e443d'),  # A young Singaporean Chinese man in his 20s with a strong Singlish accent, dry and quick.
    'rider': dict(google='voice_b0f8287a-5bb1-495c-815a-cb4416339f4b'),  # A busy Singaporean man in his 30s with a strong Singlish accent, talking fast.
    'office_m': dict(google='voice_fd81e208-cf65-47b3-972a-3c69f8cbbd44'),  # A Singaporean Chinese man in his 30s with a strong Singlish accent, dry and tired.
    'nsf_wei': dict(google='voice_a2cde5b7-2960-41c0-a0f7-238282729662'),  # A sleepy young Singaporean army boy, 20, with a strong Singlish accent, grumbling.
    'nsf_faiz': dict(google='voice_69019622-a427-47c4-b8b9-c3efd27d4861'),  # A young Malay man from Singapore, 20s, with a natural Singaporean Malay accent, relaxed and joking.
    'ahboy': dict(google='voice_0e647600-97e9-4fb6-aa25-e23648eb3321'),  # A playful young Singaporean woman with a bright, high voice and a strong Singlish accent.
    'student_f': dict(google='voice_5ebf2cac-cb82-48f7-9a08-ab6370e590c5'),  # A cheerful young Singaporean woman with a clear Singaporean accent.
}

# which person plays a kind; a situation can ask for one person, otherwise the text decides
CAST = {
    'boss': ['mei'], 'announcer': ['announcer'], 'dj': ['dj'], 'police': ['police'], 'pakcik': ['pakcik'], 'makcik': ['makcik'], 'anneh': ['anneh'], 'akka': ['akka'],
    'student_m': ['student_m'], 'student_f': ['student_f'], 'nsf': ['nsf_wei', 'nsf_faiz'], 'rider': ['rider'], 'office_m': ['office_m'], 'office_f': ['office_f'], 'ahboy': ['ahboy'],
    'uncle': ['uncle_lim', 'uncle_tan'], 'auntie': ['auntie_ong', 'auntie_goh'], 'tourist': ['tourist_us', 'tourist_uk', 'tourist_au'],
}
PART = {
    ('uncle', 'taxi_uncle_rant'): 'uncle_taxi', ('uncle', 'crash_car'): 'uncle_taxi', ('uncle', 'erp'): 'uncle_taxi', ('uncle', 'hawker_uncle_replies'): 'uncle_kopi',
    ('uncle', 'uncle_philosophy'): 'uncle_lim', ('auntie', 'cat_lady'): 'auntie_goh', ('auntie', 'hawker_uncle_replies'): 'auntie_ong',
}
# lines that only make sense from one kind of visitor
LINE = {'tourist_wow.4': 'tourist_uk', 'tourist_wow.6': 'tourist_uk', 'hot_day.7': 'tourist_uk', 'tourist_wow.1': 'tourist_us', 'crash_person_near.9': 'tourist_au', 'thank_you.9': 'tourist_us', 'tourist_wow.5': 'tourist_au'}


def person_for(kind, situation, line_id):
    if line_id in LINE and kind == 'tourist':
        return LINE[line_id]
    if (kind, situation) in PART:
        return PART[kind, situation]
    c = CAST[kind]
    return c[int(line_id.rsplit('.', 1)[1]) % len(c)]
