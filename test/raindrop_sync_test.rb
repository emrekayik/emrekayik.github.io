# Run with: ruby test/raindrop_sync_test.rb
require 'tmpdir'
require 'ostruct'

# Load the real generator without booting Jekyll or making network requests.
module Jekyll
  class Generator
    def self.safe(*) = nil
    def self.priority(*) = nil
  end

  def self.logger
    @logger ||= Object.new.tap do |logger|
      [:info, :warn, :error].each { |level| logger.define_singleton_method(level) { |*| } }
    end
  end
end
require_relative '../_plugins/raindrop_sync'

Response = Struct.new(:code, :body)

def bookmark(title)
  { 'title' => title, 'link' => "https://example.com/#{title}",
    'tags' => [], 'created' => '2026-01-01T00:00:00Z' }
end

def response(items)
  Response.new('200', JSON.generate('items' => items))
end

def check(name, responses:, cached: nil, expected:, unchanged: false)
  Dir.mktmpdir('raindrop-test') do |dir|
    cache_file = File.join(dir, '.jekyll-cache', 'raindrop_cache.json')
    if cached
      FileUtils.mkdir_p(File.dirname(cache_file))
      File.write(cache_file, JSON.generate('cached_at' => (Time.now - 90_000).iso8601,
                                         'items' => cached, 'collection_id' => '0'))
    end
    original_cache = File.read(cache_file) if File.exist?(cache_file)
    original_start = Net::HTTP.method(:start)
    calls = 0
    Net::HTTP.define_singleton_method(:start) do |*args, **kwargs, &block|
      calls += 1
      raise 'Unexpected extra request' if responses.empty?
      result = responses.shift
      raise result if result.is_a?(Exception)
      http = Object.new
      http.define_singleton_method(:request) { |*| result }
      block.call(http)
    end
    site = OpenStruct.new(source: dir, data: { 'suggestions' => [] })
    begin
      Jekyll::RaindropGenerator.new.generate(site)
    ensure
      Net::HTTP.define_singleton_method(:start, original_start)
    end
    actual = site.data['suggestions'].map { |item| item['title'] }.sort
    raise "#{name}: expected #{expected.inspect}, got #{actual.inspect}" unless actual == expected.sort
    raise "#{name}: did not consume expected responses" unless responses.empty?
    if unchanged
      current = File.read(cache_file) if File.exist?(cache_file)
      raise "#{name}: incomplete fetch changed cache" unless current == original_cache
    else
      stored = JSON.parse(File.read(cache_file))['items'].map { |item| item['title'] }.sort
      raise "#{name}: incorrect cache" unless stored == expected.sort
    end
    puts "PASS: #{name} (#{calls} requests)"
  end
end

# Override any dotenv values; never use live credentials in tests.
ENV['RAINDROP_TOKEN'] = 'test-token'
ENV['RAINDROP_COLLECTION_ID'] = '0'

check('second-page HTTP failure preserves full cache',
      responses: [response([bookmark('new')]), Response.new('503', 'unavailable')],
      cached: [bookmark('old-a'), bookmark('old-b')],
      expected: ['old-a', 'old-b'], unchanged: true)
check('second-page HTTP failure without cache discards partial data',
      responses: [response([bookmark('new')]), Response.new('429', 'rate limited')],
      expected: [], unchanged: true)
check('network exception preserves cache',
      responses: [response([bookmark('new')]), IOError.new('connection reset')],
      cached: [bookmark('old')], expected: ['old'], unchanged: true)
check('complete pagination replaces cache',
      responses: [response([bookmark('new-a')]), response([bookmark('new-b')]), response([])],
      cached: [bookmark('old')], expected: ['new-a', 'new-b'])
