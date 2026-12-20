import { slugifyStr } from "./slugify";
import type { CollectionEntry } from "astro:content";
import isPublished from "./isPublished";

const getUniqueTags = (posts: CollectionEntry<"blog">[]) => {
  let tags: string[] = [];
  const filteredPosts = posts.filter(isPublished);
  filteredPosts.forEach(post => {
    tags = [...tags, ...post.data.tags]
      .map(tag => slugifyStr(tag))
      .filter(
        (value: string, index: number, self: string[]) =>
          self.indexOf(value) === index
      );
  });
  return tags;
};

export default getUniqueTags;
