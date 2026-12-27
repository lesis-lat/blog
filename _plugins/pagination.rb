# frozen_string_literal: true

module Lesis
  class Pagination < Jekyll::Generator
    safe true

    def generate(site)
      size = site.config.fetch("home_posts_per_page")
      homes = site.pages.select { |page| page.data["layout"] == "home" }
      slices = homes.to_h do |home|
        posts = site.posts.docs.select { |post| post.data["lang"] == home.data["lang"] }
        [home, posts.sort.reverse.each_slice(size).to_a]
      end

      slices.each do |home, pages|
        pages.each_with_index do |posts, index|
          number = index + 1
          page = number == 1 ? home : add_page(site, home, number)
          page.data["posts"] = posts
          page.data["pagination"] = {
            "current" => number,
            "total" => pages.size,
            "previous" => (path(home, number - 1) if number > 1),
            "next" => (path(home, number + 1) if number < pages.size),
          }
          page.data["alternates"] = slices.filter_map do |other, other_pages|
            [other.data["lang"], path(other, number)] if number <= other_pages.size
          end.to_h
        end
      end
    end

    private

    def path(home, number)
      number == 1 ? home.url.delete_suffix("index.html") : "#{home.url.delete_suffix('index.html')}page/#{number}/"
    end

    def add_page(site, home, number)
      page = Jekyll::PageWithoutAFile.new(site, site.source, path(home, number), "index.html")
      page.data.merge!("layout" => "home", "lang" => home.data["lang"], "sitemap" => false)
      page.content = ""
      site.pages << page
      page
    end
  end
end
