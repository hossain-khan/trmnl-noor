# frozen_string_literal: true

require 'json'
require 'uri'

# Visual & headless-browser tests for Noor: Quran & Hadith (TRMNL Third Party plugin).
# Every variation uses real, 1:1 matching Arabic text, calligraphy SVG URLs,
# translations, and transliterations across all size tiers (small, medium, large).
# Run with: ./bin/trmnlp test --report report
RSpec.describe 'Noor: Quran & Hadith' do
  MARKUP_URL = 'http://localhost:8787/markup'

  let(:views_dir) { File.expand_path('../src/views', __dir__) }
  let(:shared_markup) { File.read(File.join(views_dir, 'shared.liquid')) }
  let(:full_markup) { "#{shared_markup}\n#{File.read(File.join(views_dir, 'full.liquid'))}" }
  let(:half_horizontal_markup) { "#{shared_markup}\n#{File.read(File.join(views_dir, 'half_horizontal.liquid'))}" }
  let(:half_vertical_markup) { "#{shared_markup}\n#{File.read(File.join(views_dir, 'half_vertical.liquid'))}" }
  let(:quadrant_markup) { "#{shared_markup}\n#{File.read(File.join(views_dir, 'quadrant.liquid'))}" }

  let(:sample_data) do
    JSON.parse(File.read(File.expand_path('../assets/demo/sample-data.json', __dir__)))
  end

  let(:calligraphy_svg) do
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 80" width="400" height="80"><rect x="20" y="20" width="360" height="40" fill="#000000"/></svg>'
  end

  # Mirrors src/core/data.ts `buildCalligraphyUrls()` so visual audits request
  # the exact adaptive SVG width/size presets that production sends to the API.
  def build_calligraphy_urls(raw_url, arabic_text, device: 'og_png', orientation: 'landscape')
    trimmed = raw_url.to_s.strip
    return { full: trimmed, hh: trimmed, hv: trimmed, quad: trimmed } if trimmed.empty? || !trimmed.include?('width=')

    tier = case device
           when 'frame' then 'frame'
           when 'v2' then 'x'
           else 'og'
           end
    portrait = orientation.to_s.downcase == 'portrait'

    if tier == 'frame'
      full_w, hh_w, hv_w, quad_w = portrait ? [1440, 1800, 1040, 1440] : [2400, 1800, 1800, 2200]
      full_s = '3xl'
      hh_s = hv_s = quad_s = '2xl'
    elsif tier == 'x'
      full_w, hh_w, hv_w, quad_w = portrait ? [1440, 1800, 1040, 1440] : [2200, 1800, 1800, 2200]
      full_s = hh_s = hv_s = quad_s = '2xl'
    else
      if portrait
        full_w, hh_w, hv_w, quad_w = [920, 720, 400, 440]
        hh_s = 'md'
      else
        full_w, hh_w, hv_w, quad_w = [1440, 720, 540, 920]
        hh_s = 'sm'
      end
      full_s = 'lg'
      hv_s = quad_s = 'sm'
    end

    if arabic_text.to_s.length <= 35
      short_s = tier == 'frame' ? '160' : '3xl'
      full_s = hh_s = hv_s = quad_s = short_s
    end

    rewrite = lambda do |w, size|
      uri = URI.parse(trimmed)
      params = URI.decode_www_form(uri.query.to_s).to_h
      params['width'] = w.to_s
      params['size'] = size
      uri.query = URI.encode_www_form(params)
      uri.to_s
    end

    {
      full: rewrite.call(full_w, full_s),
      hh: rewrite.call(hh_w, hh_s),
      hv: rewrite.call(hv_w, hv_s),
      quad: rewrite.call(quad_w, quad_s)
    }
  end

  def markup_mocks(overrides = {}, device: 'og_png', orientation: 'landscape')
    is_frame = device == 'frame'
    arabic_text = overrides.key?('arabic_text') ? overrides['arabic_text'].to_s : sample_data['arabic'].to_s
    translation_text = overrides.key?('translation_text') ? overrides['translation_text'].to_s : sample_data['translation'].to_s
    translit_text = overrides.key?('translit_text') ? overrides['translit_text'].to_s : sample_data['transliteration'].to_s
    show_translit = overrides.fetch('show_transliteration', false)
    arabic_len = arabic_text.length
    translation_len = translation_text.length
    translit_len = show_translit ? translit_text.length : 0

    base_svg_url = overrides['base_calligraphy_url'] || sample_data['arabic_image_url'].to_s
    cal = build_calligraphy_urls(base_svg_url, arabic_text, device:, orientation:)

    vars = {
      'content_ready' => true,
      'entry_type' => 'quran',
      'arabic_text' => arabic_text,
      'translation_text' => translation_text,
      'translit_text' => translit_text,
      'ref_text' => sample_data['reference'].to_s,
      'ar_ref_text' => sample_data['arabic_reference'].to_s,
      'grade_text' => '',
      'link_url' => sample_data['source_url'].to_s,
      'calligraphy_url_full' => cal[:full],
      'calligraphy_url_hh' => cal[:hh],
      'calligraphy_url_hv' => cal[:hv],
      'calligraphy_url_quad' => cal[:quad],
      'frame_style' => 'andalusian',
      'show_transliteration' => show_translit,
      'show_qr' => true,
      'is_frame' => is_frame,
      'arabic_len' => arabic_len,
      'translation_len' => translation_len,
      'translit_len' => translit_len,
      'total_chars' => arabic_len + translation_len + translit_len,
      'quadrant_chars' => arabic_len + translation_len,
      'mode_badge' => 'QURAN',
      'full_mode_badge' => 'DAILY AYAH',
      'resolved_title' => 'Noor: Quran & Hadith',
      'resolved_instance' => 'Dec 30, 2026',
      'hh_instance' => sample_data['arabic_reference'].to_s,
      'hv_instance_class' => 'portrait:hidden lg:portrait:block',
      'quadrant_title' => sample_data['reference'].to_s
    }.merge(overrides)

    {
      MARKUP_URL => {
        json: {
          'markup' => full_markup,
          'markup_half_horizontal' => half_horizontal_markup,
          'markup_half_vertical' => half_vertical_markup,
          'markup_quadrant' => quadrant_markup,
          'merge_variables' => vars
        }
      },
      %r{\Ahttps://api\.trmnl\.us/noor/v1/calligraphy} => {
        body: calligraphy_svg,
        headers: { 'content-type' => 'image/svg+xml' }
      }
    }
  end

  context 'with default sample Quran data' do
    %w[full half_horizontal half_vertical quadrant].each do |view|
      it "renders the #{view} view without overflow or problems" do
        screen = trmnl.render(view:, mocks: markup_mocks)
        expect(screen).to have_text('Al-Baqarah')
        expect(screen).to have_no_overflow
        expect(screen).to have_no_problems
        expect(screen).to have_no_leaked_text
        expect(screen).to have_ink
      end
    end

    it 'renders cleanly at large text scale without overflow' do
      screen = trmnl.render(view: 'full', text_scale: 'large', mocks: markup_mocks)
      expect(screen).to have_text('Al-Baqarah')
      expect(screen).to have_no_overflow
      expect(screen).to have_no_problems
    end
  end

  context 'data variation scenarios' do
    scenarios = [
      {
        id: 'small',
        label: 'Small Quran Ayah + Short Translation (Ash-Sharh 94:6)',
        payload: {
          'frame_style' => 'minimal',
          'arabic_text' => 'إِنَّ مَعَ ٱلْعُسْرِ يُسْرًۭا',
          'translation_text' => 'Indeed, with hardship [will be] ease.',
          'translit_text' => "Inna ma'al 'usri yusra",
          'ref_text' => 'Ash-Sharh • 94:6',
          'ar_ref_text' => 'سورة الشرح • ٦',
          'quadrant_title' => 'Ash-Sharh • 94:6',
          'hh_instance' => 'سورة الشرح • ٦',
          'link_url' => 'https://quran.com/94/6',
          'base_calligraphy_url' => 'https://api.trmnl.us/noor/v1/calligraphy?type=quran&ref=94%3A6&script=uthmani&width=720&size=lg&format=svg'
        },
        expected_text: 'Indeed, with hardship'
      },
      {
        id: 'medium',
        label: 'Medium Quran Ayah + Medium Translation (Al-Baqarah 2:153)',
        payload: { 'frame_style' => 'andalusian' },
        expected_text: 'seek help through patience'
      },
      {
        id: 'large',
        label: 'Large Quran Ayah + Full Translation (Al-Baqarah 2:286)',
        payload: {
          'frame_style' => 'andalusian',
          'arabic_text' => 'لَا يُكَلِّفُ ٱللَّهُ نَفْسًا إِلَّا وُسْعَهَا ۚ لَهَا مَا كَسَبَتْ وَعَلَيْهَا مَا ٱكْتَسَبَتْ ۗ رَبَّنَا لَا تُؤَاخِذْنَآ إِن نَّسِينَآ أَوْ أَخْطَأْنَا ۚ رَبَّنَا وَلَا تَحْمِلْ عَلَيْنَآ إِصْرًۭا كَمَا حَمَلْتَهُۥ عَلَى ٱلَّذِينَ مِن قَبْلِنَا ۚ رَبَّنَا وَلَا تُحَمِّلْنَا مَا لَا طَاقَةَ لَنَا بِهِۦ ۖ وَٱعْفُ عَنَّا وَٱغْفِرْ لَنَا وَٱرْحَمْنَآ ۚ أَنتَ مَوْلَىٰنَا فَٱنصُرْنَا عَلَى ٱلْقَوْمِ ٱلْكَٰفِرِينَ',
          'translation_text' => 'Allah does not charge a soul except [with that within] its capacity. It will have [the consequence of] what [good] it has gained, and it will bear [the consequence of] what [evil] it has earned. "Our Lord, do not impose blame upon us if we have forgotten or erred. Our Lord, and lay not upon us a burden like that which You laid upon those before us. Our Lord, and burden us not with that which we have no ability to bear. And pardon us; and forgive us; and have mercy upon us. You are our protector, so give us victory over the disbelieving people."',
          'translit_text' => "Laa yukalliful-laahu nafsan illaa wus'ahaa; lahaa maa kasabat wa 'alaihaa maktasabat; Rabbanaa la tu'aakhiznaa in naseenaaa aw akhtaanaa; Rabbanaa wa laa tahmil-'alainaaa isran kamaa hamaltahoo 'alal-lazeena min qablinaa; Rabbanaa wa laa tuhammilnaa maa laa taaqata lanaa bih wa'fu 'annaa waghfir lanaa warhamnaa; Anta mawlaanaa fansurnaa 'alal qawmil kaafireen",
          'ref_text' => 'Al-Baqarah • 2:286',
          'ar_ref_text' => 'سورة البقرة • ٢٨٦',
          'quadrant_title' => 'Al-Baqarah • 2:286',
          'hh_instance' => 'سورة البقرة • ٢٨٦',
          'link_url' => 'https://quran.com/2/286',
          'base_calligraphy_url' => 'https://api.trmnl.us/noor/v1/calligraphy?type=quran&ref=2%3A286&script=uthmani&width=720&size=lg&format=svg'
        },
        expected_text: 'Allah does not charge'
      },
      {
        id: 'transliteration',
        label: 'Medium Quran Ayah + Transliteration (Mihrab & Fanoos Lantern)',
        payload: { 'frame_style' => 'arch', 'show_transliteration' => true },
        expected_text: 'Yaaa ayyuhal laazeena'
      },
      {
        id: 'hadith',
        label: 'Full Hadith + Translation (40 Hadith Nawawi 33, Square Kufic)',
        payload: {
          'entry_type' => 'hadith',
          'mode_badge' => 'HADITH',
          'full_mode_badge' => 'DAILY HADITH',
          'frame_style' => 'geometric_band',
          'grade_text' => 'HASAN',
          'ref_text' => '40 Hadith Nawawi • 33',
          'ar_ref_text' => 'الأربعون النووية • ٣٣',
          'quadrant_title' => 'Nawawi • 33',
          'hh_instance' => 'الأربعون النووية • ٣٣',
          'link_url' => 'https://sunnah.com/nawawi40:33',
          'arabic_text' => 'عَنْ ابْنِ عَبَّاسٍ رَضِيَ اللَّهُ عَنْهُمَا أَنَّ رَسُولَ اللَّهِ صلى الله عليه و سلم قَالَ: "لَوْ يُعْطَى النَّاسُ بِدَعْوَاهُمْ لَادَّعَى رِجَالٌ أَمْوَالَ قَوْمٍ وَدِمَاءَهُمْ، لَكِنَّ الْبَيِّنَةَ عَلَى الْمُدَّعِي، وَالْيَمِينَ عَلَى مَنْ أَنْكَرَ" . حَدِيثٌ حَسَنٌ، رَوَاهُ الْبَيْهَقِيّ [في"السنن" 10/252]، وَغَيْرُهُ هَكَذَا، وَبَعْضُهُ فِي "الصَّحِيحَيْنِ',
          'base_calligraphy_url' => 'https://api.trmnl.us/noor/v1/calligraphy?type=hadith&ref=nawawi%3A33&script=uthmani&width=720&size=lg&format=svg',
          'translation_text' => 'On the authority of Ibn Abbas (may Allah be pleased with him), that the Messenger of Allah (peace and blessings of Allah be upon him) said: Were people to be given everything that they claimed, men would [unjustly] claim the wealth and lives of [other] people. But, the onus of proof is upon the claimant, and the taking of an oath is upon him who denies. A hasan hadeeth narrated by al-Baihaqee and others in this form, and part of it is in the two Saheehs'
        },
        expected_text: 'onus of proof'
      },
      {
        id: 'arabic_only',
        label: 'Arabic Only Short Ayah (Ad-Dhuhaa 93:3, Manuscript Cartouche)',
        payload: {
          'frame_style' => 'minimal',
          'arabic_text' => 'مَا وَدَّعَكَ رَبُّكَ وَمَا قَلَىٰ',
          'translation_text' => '',
          'translation_len' => 0,
          'ref_text' => 'Ad-Dhuhaa • 93:3',
          'ar_ref_text' => 'سُورَةُ الضُّحَىٰ • ٣',
          'quadrant_title' => 'Ad-Dhuhaa • 93:3',
          'hh_instance' => 'سُورَةُ الضُّحَىٰ • ٣',
          'link_url' => 'https://quran.com/93/3',
          'base_calligraphy_url' => 'https://api.trmnl.us/noor/v1/calligraphy?type=quran&ref=93%3A3&script=uthmani&width=740&size=lg&format=svg'
        },
        expected_text: 'Ad-Dhuhaa'
      },
      {
        id: 'empty',
        label: 'Empty / Unavailable Error State',
        payload: {
          'content_ready' => false,
          'resolved_instance' => '',
          'hh_instance' => '',
          'quadrant_title' => 'Noor: Quran & Hadith'
        },
        expected_text: 'NOOR'
      },
      {
        id: 'dark_mode',
        label: 'Dark Mode (Medium Quran Ayah, Inverted Palette)',
        payload: { 'frame_style' => 'andalusian' },
        dark_mode: true,
        expected_text: 'seek help through patience'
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
                  mocks: markup_mocks(scenario[:payload], device:, orientation:)
                }
                render_opts[:palette] = 'color-6a' if device == 'frame'
                render_opts[:dark_mode] = true if scenario[:dark_mode]
                screen = trmnl.render(**render_opts)
                expected = if scenario[:id] == 'transliteration' && view == 'quadrant'
                             'seek help through patience'
                           else
                             scenario[:expected_text]
                           end
                expect(screen.text.gsub(/\s+/, ' ')).to include(expected)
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
