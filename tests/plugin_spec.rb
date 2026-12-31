# frozen_string_literal: true

require 'json'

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

  def markup_mocks(overrides = {}, device: 'og_png')
    is_frame = device == 'frame'
    arabic_text = sample_data['arabic'].to_s
    translation_text = overrides.key?('translation_text') ? overrides['translation_text'].to_s : sample_data['translation'].to_s
    translit_text = sample_data['transliteration'].to_s
    show_translit = overrides.fetch('show_transliteration', false)
    arabic_len = arabic_text.length
    translation_len = translation_text.length
    translit_len = show_translit ? translit_text.length : 0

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
      'calligraphy_url_full' => sample_data['arabic_image_url'].to_s,
      'calligraphy_url_hh' => sample_data['arabic_image_url'].to_s,
      'calligraphy_url_hv' => sample_data['arabic_image_url'].to_s,
      'calligraphy_url_quad' => sample_data['arabic_image_url'].to_s,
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

  context 'with frame styles' do
    %w[andalusian arch geometric_band minimal].each do |style|
      it "renders the #{style} frame style cleanly on full view" do
        screen = trmnl.render(view: 'full', mocks: markup_mocks({ 'frame_style' => style }))
        expect(screen).to have_text('Al-Baqarah')
        expect(screen).to have_no_overflow
        expect(screen).to have_no_problems
      end
    end
  end

  context 'with Hadith mode and grade badge' do
    it 'renders Hadith content with grade badge cleanly' do
      screen = trmnl.render(
        view: 'full',
        mocks: markup_mocks({
          'entry_type' => 'hadith',
          'mode_badge' => 'HADITH',
          'full_mode_badge' => 'DAILY HADITH',
          'grade_text' => 'SAHIH',
          'ref_text' => 'Sahih al-Bukhari • 1',
          'link_url' => 'https://sunnah.com/bukhari:1',
          'translation_text' => 'Actions are judged by intentions, and every person will get what they intended.'
        })
      )
      expect(screen).to have_text('SAHIH')
      expect(screen).to have_text('Sahih al-Bukhari')
      expect(screen).to have_no_overflow
      expect(screen).to have_no_problems
    end
  end

  context 'with Arabic-only mode' do
    it 'renders cleanly without translation text' do
      screen = trmnl.render(
        view: 'full',
        mocks: markup_mocks({ 'translation_text' => '', 'translation_len' => 0 })
      )
      expect(screen).to have_text('Al-Baqarah')
      expect(screen).to have_no_overflow
      expect(screen).to have_no_problems
    end
  end

  context 'when upstream data is unavailable' do
    %w[full half_horizontal half_vertical quadrant].each do |view|
      it "renders error state cleanly on #{view}" do
        screen = trmnl.render(
          view:,
          mocks: markup_mocks({
            'content_ready' => false,
            'resolved_instance' => '',
            'hh_instance' => ''
          })
        )
        expect(screen).to have_text('NOOR')
        expect(screen).to have_no_overflow
        expect(screen).to have_no_problems
      end
    end
  end

  context 'across devices and orientations' do
    %w[og_png og_bwry v2 frame].each do |device|
      %w[landscape portrait].each do |orientation|
        it "renders full view on #{device} (#{orientation}) without overflow" do
          render_opts = {
            view: 'full',
            device:,
            orientation:,
            mocks: markup_mocks({}, device:)
          }
          render_opts[:palette] = 'color-6a' if device == 'frame'
          screen = trmnl.render(**render_opts)
          expect(screen).to have_text('Al-Baqarah')
          expect(screen).to have_no_overflow
          expect(screen).to have_no_problems
        end
      end
    end
  end
end
