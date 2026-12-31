# frozen_string_literal: true

require 'json'
require 'uri'

# Visual & headless-browser tests for Noor: Quran & Hadith (TRMNL Third Party plugin).
# Run with: ./bin/trmnlp test --report report
# Docs: https://github.com/usetrmnl/trmnlp#third-party-plugins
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
      'resolved_instance' => 'Dec 17, 2026',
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
        id: 'default',
        label: 'Quran Ayah (Andalusian Rub el Hizb, QR ON)',
        payload: { 'frame_style' => 'andalusian' },
        expected_text: 'Allah does not charge'
      },
      {
        id: 'transliteration',
        label: 'Quran Ayah + Transliteration (Mihrab & Fanoos Lantern)',
        payload: { 'frame_style' => 'arch', 'show_transliteration' => true },
        expected_text: 'La yukallifullahu'
      },
      {
        id: 'hadith',
        label: 'Sahih Hadith + Grade Badge (Square Kufic Fretwork)',
        payload: {
          'entry_type' => 'hadith',
          'mode_badge' => 'HADITH',
          'full_mode_badge' => 'DAILY HADITH',
          'frame_style' => 'geometric_band',
          'grade_text' => 'SAHIH',
          'ref_text' => '40 Hadith Nawawi • 33',
          'ar_ref_text' => 'الأربعون النووية • ٣٣',
          'quadrant_title' => 'Nawawi • 33',
          'link_url' => 'https://sunnah.com/nawawi40:33',
          'base_calligraphy_url' => 'https://api.trmnl.us/noor/v1/calligraphy?type=hadith&ref=nawawi%3A33&script=uthmani&width=720&size=lg&format=svg',
          'translation_text' => 'If people were given according to their claims, some would claim the wealth and blood of others; the burden of proof is on the claimant.'
        },
        expected_text: 'burden of proof'
      },
      {
        id: 'arabic_only',
        label: 'Arabic Only (Manuscript Cartouche)',
        payload: { 'frame_style' => 'minimal', 'translation_text' => '', 'translation_len' => 0 },
        expected_text: 'Al-Baqarah'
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
        label: 'Dark Mode (Inverted Palette)',
        payload: { 'frame_style' => 'andalusian' },
        dark_mode: true,
        expected_text: 'Allah does not charge'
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
                             'Allah does not charge'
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
