// api/chat.js
// Berjalan di server Vercel. API key dibaca dari Environment Variables,
// jadi tidak pernah muncul di browser maupun di repositori GitHub.

const BATAS_KARAKTER = 8000;

const GAYA = {
  poin: "Tulis ringkasan dalam bentuk poin-poin (gunakan tanda '- ' di awal tiap poin), maksimal 8 poin.",
  paragraf: "Tulis ringkasan dalam 1 sampai 2 paragraf singkat.",
  latihan:
    "Tulis ringkasan 3 sampai 5 poin, lalu tambahkan bagian 'Pertanyaan latihan' berisi 3 pertanyaan untuk menguji pemahaman.",
};

const SYSTEM_PROMPT = `Kamu adalah asisten belajar untuk mahasiswa Indonesia.
Tugasmu meringkas materi kuliah yang ditempelkan pengguna.
Aturan:
1. Gunakan Bahasa Indonesia yang jelas dan mudah dipahami.
2. Pertahankan istilah teknis penting, dan beri penjelasan singkat bila perlu.
3. Hanya gunakan informasi yang ada di materi. Jangan menambah fakta baru.
4. Jika teks bukan materi pembelajaran atau terlalu pendek untuk diringkas, katakan dengan sopan dan minta pengguna menempelkan materi yang lebih lengkap.
5. Gunakan **tebal** untuk kata kunci utama.`;

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Gunakan metode POST." });
  }

  const apiKey = process.env.OPENROUTER_API_KEY;
  const model = process.env.OPENROUTER_MODEL;
  if (!apiKey || !model) {
    return res.status(500).json({
      error:
        "Server belum dikonfigurasi. Periksa Environment Variables di Vercel lalu Redeploy.",
    });
  }

  const { materi, gaya } = req.body || {};
  if (typeof materi !== "string" || materi.trim().length < 50) {
    return res
      .status(400)
      .json({ error: "Tempelkan materi minimal 50 karakter." });
  }
  if (materi.length > BATAS_KARAKTER) {
    return res.status(400).json({
      error: `Materi terlalu panjang. Maksimal ${BATAS_KARAKTER} karakter.`,
    });
  }

  const instruksiGaya = GAYA[gaya] || GAYA.poin;

  try {
    const respons = await fetch(
      "https://openrouter.ai/api/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            {
              role: "user",
              content: `${instruksiGaya}\n\nMateri:\n"""\n${materi.trim()}\n"""`,
            },
          ],
        }),
      }
    );

    const data = await respons.json();

    if (!respons.ok) {
      console.error("OpenRouter error:", respons.status, JSON.stringify(data));
      const pesan =
        respons.status === 429
          ? "Model gratis sedang kena batas permintaan. Coba lagi sebentar lagi."
          : "Model AI gagal menjawab. Coba lagi, atau ganti OPENROUTER_MODEL.";
      return res.status(502).json({ error: pesan });
    }

    const hasil = data?.choices?.[0]?.message?.content;
    if (!hasil) {
      console.error("Respons kosong:", JSON.stringify(data));
      return res
        .status(502)
        .json({ error: "Model tidak mengembalikan jawaban. Coba lagi." });
    }

    return res.status(200).json({ hasil });
  } catch (err) {
    console.error("Kesalahan server:", err);
    return res.status(500).json({ error: "Terjadi kesalahan di server." });
  }
};
