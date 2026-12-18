# frozen_string_literal: true

require 'json'

# Noor: Quran & Hadith RSpec suite (`./bin/trmnlp test --report report`)
# Docs: https://github.com/usetrmnl/trmnlp/blob/main/docs/testing.md
RSpec.describe 'Noor: Quran & Hadith' do
  let(:sample_data) do
    JSON.parse(File.read(File.expand_path('../assets/demo/sample-data.json', __dir__)))
  end

  let(:calligraphy_svg) do
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 80" width="400" height="80"><rect x="20" y="20" width="360" height="40" fill="#000000"/></svg>'
  end

  # Match all query parameter combinations for the polling URL & calligraphy SVG
  let(:mocks) do
    {
      %r{\Ahttps://api\.trmnl\.us/noor/v1/daily} => {
        json: sample_data
      },
      %r{\Ahttps://api\.trmnl\.us/noor/v1/calligraphy} => {
        body: calligraphy_svg,
        headers: { 'content-type' => 'image/svg+xml' }
      }
    }
  end

  let(:custom_fields) do
    {
      'content_type' => 'quran',
      'translation' => 'en.sahih',
      'show_transliteration' => 'false',
      'script' => 'uthmani',
      'frame_style' => 'andalusian',
      'selection_mode' => 'curated',
      'verse_length' => 'auto',
      'show_qr' => 'true'
    }
  end

  it_behaves_like 'a publishable recipe'

  context 'with sample Quran data' do
    %w[full half_horizontal half_vertical quadrant].each do |view|
      it "renders the #{view} view without overflow or problems" do
        screen = trmnl.render(view:, mocks:, custom_fields:)
        expect(screen).to have_text('Al-Baqarah')
        expect(screen).to have_no_overflow
        expect(screen).to have_no_problems
      end
    end

    it 'renders cleanly at large text scale without overflow' do
      screen = trmnl.render(view: 'full', text_scale: 'large', mocks:, custom_fields:)
      expect(screen).to have_text('Al-Baqarah')
      expect(screen).to have_no_overflow
      expect(screen).to have_no_problems
    end

    it 'shows transliteration when enabled and hides QR when disabled' do
      fields = custom_fields.merge('show_transliteration' => 'true', 'show_qr' => 'false')
      screen = trmnl.render(view: 'full', mocks:, custom_fields: fields)
      expect(screen).to have_text('La yukallifullahu')
      expect(screen).not_to have_text('Listen & Tafsir')
      expect(screen).to have_no_overflow
      expect(screen).to have_no_problems
    end

    it 'falls back cleanly to text when arabic_image_url is absent' do
      %w[full half_horizontal half_vertical quadrant].each do |view|
        screen = trmnl.render(view:, variables: sample_data.merge('arabic_image_url' => nil), custom_fields:)
        expect(screen).to have_text('Al-Baqarah')
        expect(screen).to have_no_overflow
        expect(screen).to have_no_problems
      end
    end

    it 'renders Arabic-only mode cleanly when translation is none' do
      fields = custom_fields.merge('translation' => 'none')
      screen = trmnl.render(view: 'full', mocks:, custom_fields: fields)
      expect(screen).to have_text('Al-Baqarah')
      expect(screen).not_to have_text('Allah does not charge')
      expect(screen).to have_no_overflow
      expect(screen).to have_no_problems
    end

    context 'across all 4 geometric frame styles on OG and TRMNL X' do
      %w[andalusian arch geometric_band minimal].each do |style|
        %w[og_png v2].each do |device|
          %w[full half_vertical].each do |view|
            it "renders #{style} frame on #{device} (#{view})" do
              screen = trmnl.render(
                view:,
                device:,
                variables: sample_data,
                custom_fields: custom_fields.merge('frame_style' => style)
              )
              expect(screen).to have_text('Al-Baqarah')
              expect(screen).to have_no_cut_text
              expect(screen).to have_no_overflow
              expect(screen).to have_no_problems
            end
          end
        end
      end
    end

    context 'baseline Kindle checks across orientations' do
      %w[landscape portrait].each do |orientation|
        %w[full half_horizontal half_vertical quadrant].each do |view|
          it "renders cleanly on amazon_kindle_2024 (#{orientation}, #{view})" do
            screen = trmnl.render(
              view:,
              device: 'amazon_kindle_2024',
              orientation:,
              variables: sample_data,
              custom_fields:
            )
            expect(screen).to have_text('Al-Baqarah')
            expect(screen).to have_no_cut_text
            expect(screen).to have_no_overflow
            expect(screen).to have_no_problems
          end
        end
      end
    end
  end

  # Stress-test realistic data edge cases across devices, orientations, and all 4 views.
  # Every non-empty scenario renders the production HTTPS calligraphy SVG via arabic_image_url
  # (the API-shaped image path), not the plain Arabic text fallback.
  # Output is parsed by `scripts/generate-layout-tests-md.js` to build `tests/LAYOUT_TESTS.md`.
  context 'data variation scenarios' do
    scenarios = [
      {
        id: 'empty',
        label: 'Empty / unavailable state',
        payload: { 'has_data' => false, 'arabic' => '', 'translation' => '' },
        fields: {},
        expected_text: 'NOOR'
      },
      {
        id: 'minimal',
        label: 'Short Ayah (Ash-Sharh 94:6, Minimal frame)',
        payload: {
          'has_data' => true,
          'type' => 'quran',
          'arabic' => 'إِنَّ مَعَ الْعُسْرِ يُسْرًا',
          'arabic_image_url' => 'https://api.trmnl.us/noor/v1/calligraphy?type=quran&ref=94%3A6&script=uthmani&width=720&size=lg&format=svg',
          'translation' => 'Indeed, with hardship comes ease.',
          'transliteration' => 'Inna ma\'al usri yusra',
          'reference' => 'Ash-Sharh • 94:6',
          'arabic_reference' => 'سورة الشرح • ٦',
          'grade' => nil,
          'source_url' => 'https://quran.com/94/6',
          'date' => '2026-12-17'
        },
        fields: { 'frame_style' => 'minimal', 'verse_length' => 'concise' },
        expected_text: 'Ash-Sharh',
        tail_text: 'with hardship comes ease.'
      },
      {
        id: 'transliteration',
        label: 'Medium Ayah with Show Transliteration ON (Al-Baqarah 2:286)',
        payload: {
          'has_data' => true,
          'type' => 'quran',
          'arabic' => 'لَا يُكَلِّفُ اللَّهُ نَفْسًا إِلَّا وُسْعَهَا',
          'arabic_image_url' => 'https://api.trmnl.us/noor/v1/calligraphy?type=quran&ref=2%3A286&script=uthmani&width=720&size=lg&format=svg',
          'translation' => 'Allah does not charge a soul except with that within its capacity.',
          'transliteration' => 'La yukallifullahu nafsan illa wus\'aha',
          'reference' => 'Al-Baqarah • 2:286',
          'arabic_reference' => 'سورة البقرة • ٢٨٦',
          'grade' => nil,
          'source_url' => 'https://quran.com/2/286',
          'date' => '2026-12-17'
        },
        fields: { 'frame_style' => 'andalusian', 'show_transliteration' => 'true' },
        expected_text: 'Al-Baqarah',
        tail_text: 'within its capacity.',
        full_tail_text: 'La yukallifullahu nafsan illa wus\'aha'
      },
      {
        id: 'hadith',
        label: 'Long Sahih Hadith with Mihrab Arch (40 Hadith Nawawi 33)',
        payload: {
          'has_data' => true,
          'type' => 'hadith',
          'arabic_image_url' => 'https://api.trmnl.us/noor/v1/calligraphy?type=hadith&ref=nawawi%3A33&script=uthmani&width=720&size=lg&format=svg',
          'arabic' => 'عَنِ ابْنِ عَبَّاسٍ رَضِيَ اللَّهُ عَنْهُمَا أَنَّ رَسُولَ اللَّهِ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ قَالَ: لَوْ يُعْطَى النَّاسُ بِدَعْوَاهُمْ لَادَّعَى رِجَالٌ أَمْوَالَ قَوْمٍ وَدِمَاءَهُمْ، لَكِنَّ الْبَيِّنَةَ عَلَى الْمُدَّعِي، وَالْيَمِينَ عَلَى مَنْ أَنْكَرَ.',
          'translation' => 'On the authority of Ibn Abbas (may Allah be pleased with him), that the Messenger of Allah (peace and blessings of Allah be upon him) said: Were people to be given everything that they claimed, men would unjustly claim the wealth and lives of other people. But, the onus of proof is upon the claimant, and the taking of an oath is upon him who denies.',
          'transliteration' => nil,
          'reference' => '40 Hadith Nawawi • 33',
          'arabic_reference' => 'الأربعون النووية • ٣٣',
          'grade' => 'Sahih',
          'source_url' => 'https://sunnah.com/nawawi40:33',
          'date' => '2026-12-17'
        },
        fields: { 'content_type' => 'hadith', 'frame_style' => 'arch', 'verse_length' => 'any' },
        expected_text: 'Nawawi',
        tail_text: 'upon him who denies.'
      },
      {
        id: 'long_text',
        label: 'Very Long Ayah + Transliteration ON (An-Noor 24:35)',
        payload: {
          'has_data' => true,
          'type' => 'quran',
          'arabic_image_url' => 'https://api.trmnl.us/noor/v1/calligraphy?type=quran&ref=24%3A35&script=uthmani&width=720&size=lg&format=svg',
          'arabic' => 'اللَّهُ نُورُ السَّمَاوَاتِ وَالْأَرْضِ مَثَلُ نُورِهِ كَمِشْكَاةٍ فِيهَا مِصْبَاحٌ الْمِصْبَاحُ فِي زُجَاجَةٍ الزُّجَاجَةُ كَأَنَّهَا كَوْكَبٌ دُرِّيٌّ يُوقَدُ مِن شَجَرَةٍ مُّبَارَكَةٍ زَيْتُونَةٍ لَّا شَرْقِيَّةٍ وَلَا غَرْبِيَّةٍ يَكَادُ زَيْتُهَا يُضِيءُ وَلَوْ لَمْ تَمْسَسْهُ نَارٌ نُّورٌ عَلَى نُورٍ يَهْدِي اللَّهُ لِنُورِهِ مَن يَشَاءُ وَيَضْرِبُ اللَّهُ الْأَمْثَالَ لِلنَّاسِ وَاللَّهُ بِكُلِّ شَيْءٍ عَلِيمٌ',
          'translation' => 'Allah is the Light of the heavens and the earth. The example of His light is like a niche within which is a lamp, the lamp is within glass, the glass as if it were a pearly white star lit from the oil of a blessed olive tree, neither of the east nor of the west, whose oil would almost glow even if untouched by fire. Light upon light. Allah guides to His light whom He wills. And Allah presents examples for the people, and Allah is Knowing of all things.',
          'transliteration' => 'Allaahu noorus samaawaati wal ard; masalu noorihee kamishkaatin feehaa misbaah; almisbaahu fee zujaajatin azzujaajatu ka annahaa kawkabun durriyyuny yooqadu min shajaratim mubaarakatin zaitoonatil laa sharqiyyatinw wa laa gharbiyyatiny yakaadu zaituhaa yudeee-u wa law lam tamsashu naar; noorun \'alaa noor; yahdil laahu linoorihee mai yashaaa\'; wa yadribul laahul amsaala linnaas; wallaahu bikulli shai-in \'Aleem',
          'reference' => 'An-Noor • 24:35',
          'arabic_reference' => 'سورة النور • ٣٥',
          'grade' => nil,
          'source_url' => 'https://quran.com/24/35',
          'date' => '2026-12-17'
        },
        fields: { 'frame_style' => 'geometric_band', 'show_transliteration' => 'true', 'verse_length' => 'any' },
        expected_text: 'An-Noor',
        tail_text: 'Knowing of all things.'
      },
      {
        id: 'toggled',
        label: 'Arabic-only mode with QR disabled (Al-Baqarah 2:152)',
        payload: {
          'has_data' => true,
          'type' => 'quran',
          'arabic_image_url' => 'https://api.trmnl.us/noor/v1/calligraphy?type=quran&ref=2%3A152&script=uthmani&width=720&size=lg&format=svg',
          'arabic' => 'فَاذْكُرُونِي أَذْكُرْكُمْ وَاشْكُرُوا لِي وَلَا تَكْفُرُونِ',
          'translation' => 'So remember Me; I will remember you. And be grateful to Me and do not deny Me.',
          'transliteration' => 'Fadhkuruni adhkurkum washkuru li wa la takfurun',
          'reference' => 'Al-Baqarah • 2:152',
          'arabic_reference' => 'سورة البقرة • ١٥٢',
          'grade' => nil,
          'source_url' => 'https://quran.com/2/152',
          'date' => '2026-12-17'
        },
        fields: { 'translation' => 'none', 'show_qr' => 'false', 'frame_style' => 'andalusian' },
        expected_text: 'Al-Baqarah'
      },
      {
        id: 'calligraphy',
        label: 'Calligraphy SVG with IndoPak script (Al-Baqarah 2:286)',
        payload: {
          'has_data' => true,
          'type' => 'quran',
          'arabic' => 'لَا يُكَلِّفُ اللَّهُ نَفْسًا إِلَّا وُسْعَهَا',
          'arabic_image_url' => 'https://api.trmnl.us/noor/v1/calligraphy?type=quran&ref=2%3A286&script=indopak&width=720&size=lg&format=svg',
          'translation' => 'Allah does not charge a soul except with that within its capacity.',
          'transliteration' => 'La yukallifullahu nafsan illa wus\'aha',
          'reference' => 'Al-Baqarah • 2:286',
          'arabic_reference' => 'سورة البقرة • ٢٨٦',
          'grade' => nil,
          'source_url' => 'https://quran.com/2/286',
          'date' => '2026-12-17'
        },
        fields: { 'frame_style' => 'andalusian', 'script' => 'indopak' },
        expected_text: 'Al-Baqarah',
        tail_text: 'within its capacity.'
      },
      {
        id: 'bangla',
        label: 'Bangla translation (Al-Baqarah 2:286, bn.bengali)',
        payload: {
          'has_data' => true,
          'type' => 'quran',
          'arabic' => 'لَا يُكَلِّفُ اللَّهُ نَفْسًا إِلَّا وُسْعَهَا',
          'arabic_image_url' => 'https://api.trmnl.us/noor/v1/calligraphy?type=quran&ref=2%3A286&script=uthmani&width=720&size=lg&format=svg',
          'translation' => 'আল্লাহ কারও ওপর তার সামর্থ্যের বাইরে বোঝা চাপান না।',
          'transliteration' => nil,
          'reference' => 'Al-Baqarah • 2:286',
          'arabic_reference' => 'سورة البقرة • ٢٨٦',
          'grade' => nil,
          'source_url' => 'https://quran.com/2/286',
          'date' => '2026-12-17'
        },
        fields: { 'translation' => 'bn.bengali', 'frame_style' => 'arch' },
        expected_text: 'Al-Baqarah',
        tail_text: 'চাপান না।'
      },
      {
        id: 'urdu',
        label: 'Urdu RTL translation (Al-Baqarah 2:286, ur.jalandhry)',
        payload: {
          'has_data' => true,
          'type' => 'quran',
          'arabic' => 'لَا يُكَلِّفُ اللَّهُ نَفْسًا إِلَّا وُسْعَهَا',
          'arabic_image_url' => 'https://api.trmnl.us/noor/v1/calligraphy?type=quran&ref=2%3A286&script=uthmani&width=720&size=lg&format=svg',
          'translation' => 'اللہ کسی جان پر اس کی طاقت سے زیادہ بوجھ نہیں ڈالتا، اسی کے لیے ہے جو اس نے کمایا اور اسی پر ہے جو اس نے کمایا۔',
          'transliteration' => nil,
          'reference' => 'Al-Baqarah • 2:286',
          'arabic_reference' => 'سورة البقرة • ٢٨٦',
          'grade' => nil,
          'source_url' => 'https://quran.com/2/286',
          'date' => '2026-12-17'
        },
        fields: { 'translation' => 'ur.jalandhry', 'frame_style' => 'geometric_band' },
        expected_text: 'Al-Baqarah',
        tail_text: 'جو اس نے کمایا۔'
      },
      {
        id: 'dark_mode',
        label: 'Dark mode (inverted palette)',
        payload: {},
        fields: {},
        dark_mode: true,
        expected_text: 'Al-Baqarah',
        tail_text: 'within its capacity.'
      }
    ]

    targets = %w[og_png og_bwry v2 frame]

    scenarios.each do |scenario|
      context "[#{scenario[:id]}] #{scenario[:label]}" do
        targets.each do |device|
          %w[landscape portrait].each do |orientation|
            %w[full half_horizontal half_vertical quadrant].each do |view|
              it "renders on #{device} (#{orientation}, #{view})" do
                render_opts = {
                  view:,
                  device:,
                  orientation:,
                  mocks:,
                  variables: sample_data.merge(scenario[:payload]),
                  custom_fields: custom_fields.merge(scenario[:fields])
                }
                render_opts[:palette] = 'color-6a' if device == 'frame'
                render_opts[:dark_mode] = true if scenario[:dark_mode]
                screen = trmnl.render(**render_opts)
                normalized_text = screen.text.gsub(/\s+/, ' ')
                expect(normalized_text).to include(scenario[:expected_text])
                expect(normalized_text).to include(scenario[:tail_text]) if scenario[:tail_text]
                if view == 'full' && scenario[:full_tail_text]
                  expect(normalized_text).to include(scenario[:full_tail_text])
                end
                has_calligraphy = scenario[:payload]['has_data'] != false &&
                  (scenario[:payload].key?('arabic_image_url') ?
                    scenario[:payload]['arabic_image_url'] : sample_data['arabic_image_url'])
                if has_calligraphy &&
                   !(view == 'quadrant' && %w[hadith long_text].include?(scenario[:id]))
                  cal_img = screen.evaluate(<<~JS)
                    (() => {
                      const im = document.querySelector('.view img.image--adaptive:not([src^="data:"])');
                      if (!im) return null;
                      const r = im.getBoundingClientRect();
                      return { complete: im.complete, naturalWidth: im.naturalWidth,
                               naturalHeight: im.naturalHeight, width: r.width, height: r.height };
                    })()
                  JS
                  expect(cal_img).not_to be_nil,
                    "expected calligraphy image to render for #{scenario[:id]} on #{device} (#{orientation}, #{view})"
                  expect(cal_img['complete']).to be(true)
                  expect(cal_img['naturalWidth']).to be > 0
                  expect(cal_img['width']).to be > 0
                  expect(cal_img['height']).to be > 0
                end
                expect(screen).to have_no_cut_text
                expect(screen).to have_no_overflow
                expect(screen).to have_no_problems
              end
            end
          end
        end
      end
    end
  end
end
