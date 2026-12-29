<script module>
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import { LoremIpsum } from '@utils/lorem-ipsum';

  import MarkdownRenderer from '.';

  const { Story } = defineMeta({
    title: 'Molecules/Markdown Renderer',
    component: MarkdownRenderer,
    tags: ['autodocs'],
    argTypes: {
      content: { control: 'text' },
      isInline: { control: false },
    },
    render: template
  });
</script>

{#snippet template(args)}
  <div class="u-markdown">
    <MarkdownRenderer content={args.content ?? LoremIpsum.mdCode} {...args} />
  </div>
{/snippet}

<Story name="Default" args={{ content: LoremIpsum.mdCode }} />

<Story
  name="Image Carousel"
  args={{
    content: `Images glued together on one line become a carousel:

![A placeholder image](https://picsum.photos/id/1018/1200/800 "First caption")![Another placeholder image](https://picsum.photos/id/1015/1200/800 "Second caption (with parentheses)")![A third placeholder image](https://picsum.photos/id/1016/800/1200)

Images separated by a line break stay as they are:

![A placeholder image](https://picsum.photos/id/1018/1200/800 "Not in a carousel")
![Another placeholder image](https://picsum.photos/id/1015/1200/800 "Not in a carousel either")`
  }}
/>
