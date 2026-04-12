
import { supabase } from '../supabaseClient';

export const seedOperationalData = async () => {
  try {
    // 1. Ensure Categories Exist
    const categories = [
      { name: 'Workforce Management', slug: 'workforce' },
      { name: 'Logistics & Supply Chain', slug: 'logistics' },
      { name: 'AI & Automation', slug: 'ai-automation' },
      { name: 'Content Strategy', slug: 'content-strategy' }
    ];

    const { data: existingCats } = await supabase.from('categories').select('*');
    let categoryMap: Record<string, string> = {};

    if (existingCats && existingCats.length > 0) {
      existingCats.forEach(c => categoryMap[c.slug] = c.id);
    }

    for (const cat of categories) {
      if (!categoryMap[cat.slug]) {
        const { data, error } = await supabase.from('categories').insert([cat]).select('id').single();
        if (!error && data) categoryMap[cat.slug] = data.id;
      }
    }

    // 2. Define High-Quality Posts
    const posts = [
      {
        title: 'Mastering Workforce Management in 2026',
        category_slug: 'workforce',
        blocks: [
          {
            type: 'text',
            data: { html: '<h3>The Evolution of Staff Coordination</h3><p>In the modern industrial landscape, managing a global workforce requires more than just spreadsheets. It demands real-time visibility into staff locations, contract statuses, and travel logistics. Our platform bridges the gap between administrative oversight and field operations, ensuring every team member is exactly where they need to be, when they need to be there.</p>' }
          },
          {
            type: 'html',
            data: { content: '<div class="table-wrapper"><table class="w-full border-collapse"><thead><tr><th>Metric</th><th>Traditional Method</th><th>AI-Enhanced Method</th></tr></thead><tbody><tr><td>Onboarding Time</td><td>14 Days</td><td>2 Days</td></tr><tr><td>Compliance Accuracy</td><td>88%</td><td>99.9%</td></tr><tr><td>Staff Retention</td><td>65%</td><td>82%</td></tr></tbody></table></div>' }
          },
          {
            type: 'text',
            data: { html: '<h3>Strategic Resource Allocation</h3><p>By leveraging predictive analytics, managers can now anticipate staffing needs weeks in advance. This proactive approach minimizes downtime and optimizes project timelines, especially in high-stakes environments like international purchasing trips or large-scale manufacturing deployments.</p>' }
          }
        ]
      },
      {
        title: 'The Future of Logistics: Real-Time Container Tracking',
        category_slug: 'logistics',
        blocks: [
          {
            type: 'text',
            data: { html: '<h3>Transparency in the Supply Chain</h3><p>Gone are the days of "black hole" logistics where shipments disappear for weeks. Modern supply chain management relies on granular tracking at every stage—from the moment a container is marked "Ready" at the factory to its final arrival at the warehouse.</p>' }
          },
          {
            type: 'html',
            data: { content: '<ul class="space-y-4"><li><strong>Stage 1: Ready</strong> - Quality control passed and items packed.</li><li><strong>Stage 2: Paid</strong> - Financial clearance and customs documentation finalized.</li><li><strong>Stage 3: Sent</strong> - Vessel departure and real-time transit monitoring.</li><li><strong>Stage 4: Arrived</strong> - Port clearance and last-mile delivery initiation.</li></ul>' }
          },
          {
            type: 'image',
            data: { url: 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&q=80&w=2000' }
          }
        ]
      },
      {
        title: 'AI-Powered Schedule Synchronization: A Technical Deep Dive',
        category_slug: 'ai-automation',
        blocks: [
          {
            type: 'text',
            data: { html: '<h3>Bridging the Gap Between PDF and Reality</h3><p>Our AI engine uses advanced natural language processing to extract complex travel schedules from unstructured PDF and Excel documents. This eliminates manual data entry errors and ensures that every flight, meeting, and hotel stay is perfectly synchronized across the entire organization.</p>' }
          },
          {
            type: 'html',
            data: { content: '<div class="bg-slate-900 p-8 rounded-3xl text-emerald-400 font-mono text-sm shadow-2xl"><code>// AI Extraction Logic Example<br/>const schedule = await gemini.parse(pdfData);<br/>await supabase.from("staff_schedules").upsert(schedule);</code></div>' }
          }
        ]
      }
    ];

    // 3. Insert Posts and Blocks
    for (const postData of posts) {
      const { data: post, error: postError } = await supabase
        .from('posts')
        .insert([{
          title: postData.title,
          category_id: categoryMap[postData.category_slug],
          is_published: true,
          visibility: 'public'
        }])
        .select('id')
        .single();

      if (postError || !post) continue;

      const blocksToInsert = postData.blocks.map((b, i) => ({
        post_id: post.id,
        type: b.type,
        data: b.data,
        order: i
      }));

      await supabase.from('post_blocks').insert(blocksToInsert);
    }

    return true;
  } catch (error) {
    console.error('Seeding Error:', error);
    return false;
  }
};
