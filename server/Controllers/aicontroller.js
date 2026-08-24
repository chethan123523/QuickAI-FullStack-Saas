import { response } from "express";
import OpenAI from "openai";
import sql from "../configs/db.js";
import { clerkClient } from "@clerk/express";
import { v2 as cloudinary } from 'cloudinary';
import fs from 'fs';
import axios from "axios";
import FormData from "form-data";
import  pdf from "pdf-parse";


const AI = new OpenAI({
    apiKey: process.env.GEMINI_API_KEY,
    baseURL: "https://generativelanguage.googleapis.com/v1beta/openai/"
});
export const generateArticle = async (req, res) => {
    if (process.env.MOCK_AI === "true") {
        return res.json({
            success: true,
            content: "Mock article generated successfully!!)",
        })
    }
    try {
        const { userId } = await req.auth();
        const { prompt, length } = req.body;
        const plan = req.plan;
        const free_usage = req.free_usage;

        if (plan !== 'premium' && free_usage >= 10) {
            return res.json({ success: false, message: "Limit reached.Upgrade to continue." })
        }
        const response = await AI.chat.completions.create({
            model: "gemini-2.5-flash",
            messages: [
                {
                    role: "user",
                    content: `Write a detailed ${length} word article on "${prompt}".

Requirements:
- Write at least ${length} words.
- Include an introduction.
- Use headings and subheadings.
- Explain each point with examples.
- End with a conclusion.
- Return only the article in Markdown format.`,
                },
            ],
            temperature: 0.7,
            max_tokens: 3000,

        });

        const content = response.choices[0].message.content
        await sql`INSERT INTO creations (user_id,prompt,content,type)VALUES(${userId},${prompt},${content},'article')`;

        if (plan !== 'premium') {
            await clerkClient.users.updateUserMetadata(userId, {
                privateMetadata: {
                    free_usage: free_usage + 1
                }
            })
        }
        res.json({ success: true, content })
    } catch (error) {
        console.log("Status:", error.status);
        console.log("Message:", error.message);
        console.log("Response Body:", error.response?.data);
        console.dir(error, { depth: null });
        res.json({ success: false, message: error.message })
    }
}
export const generateBlogTitle = async (req, res) => {
    if (process.env.MOCK_AI === "true") {
        return res.json({
            success: true,
            content: "Mock Title list"
        })
    }
    try {
        const { userId } = await req.auth();
        const { prompt } = req.body;
        const plan = req.plan;
        const free_usage = req.free_usage;

        if (plan !== 'premium' && free_usage >= 10) {
            return res.json({ success: false, message: "Limit reached.Upgrade to continue." })
        }
        const response = await AI.chat.completions.create({
            model: "gemini-2.5-flash",

            messages: [
                {
                    role: "user",
                    content: `
Generate exactly 10 unique, SEO-friendly blog titles for the topic "${prompt}".

Rules:
- Generate exactly 10 titles.
- Number them from 1 to 10.
- Each title must be on a new line.
- Each title should be between 8 and 15 words.
- Make them catchy and click-worthy.
- Do NOT include explanations.
- Return ONLY the numbered list in Markdown.
`,
                },
            ],
            temperature: 0.7,
            max_tokens: 1200,

        });

        const content = response.choices[0].message.content
        await sql`INSERT INTO creations (user_id,prompt,content,type)VALUES(${userId},${prompt},${content},'blog-title')`;

        if (plan !== 'premium') {
            await clerkClient.users.updateUserMetadata(userId, {
                privateMetadata: {
                    free_usage: free_usage + 1
                }
            })
        }
        res.json({ success: true, content })
    } catch (error) {
        console.log(error.message)
        res.json({ success: false, message: error.message })
    }
}

export const generateImage = async (req, res) => {
    if (process.env.MOCK_AI === "true") {
        return res.json({
            success: true,
            content: "https://picsum.photos/600/400",
        })
    }
    try {
        const { userId } = await req.auth();
        const { prompt, publish } = req.body;
        const plan = req.plan;

        // if(plan!== 'premium'){
        //    return res.json({success:false,message:"This feature is only availabel for premium subscriptions."})
        //}
        const formData = new FormData()
        formData.append('prompt', prompt)
        const { data } = await axios.post('https://clipdrop-api.co/text-to-image/v1', formData, {
            headers: { 'x-api-key': process.env.CLIPDROP_API_KEY },
            responseType: "arraybuffer",
        }
        )
        const base64Image = `data:image/png;base64,${Buffer.from(data, 'binary').toString('base64')}`;

        const { secure_url } = await cloudinary.uploader.upload(base64Image)


        await sql`INSERT INTO creations (user_id,prompt,content,type,publish)VALUES(${userId},${prompt},${secure_url},'image',${publish ?? false})`;

        res.json({ success: true, content: secure_url })
    } catch (error) {
    console.log("Status:", error.response?.status);
    console.log("Message:", error.message);

    if (error.response?.data) {
        console.log(error.response.data.toString());
    }

    res.json({
        success: false,
        message: error.message,
    });
}
        res.json({ success: false, message: error.message })
    }




export const removeImageBackground = async (req, res) => {
    if (process.env.MOCK_AI === "true") {
        return res.json({
            success: true,
            content: "https://picsum.photos/600/400"
        })
    }
    try {
        const { userId } = await req.auth();
        const image = req.file;
        const plan = req.plan;

        //if (plan !== 'premium') {
          //  return res.json({ success: false, message: "This feature is only availabel for premium subscriptions." })
        //}

        const { secure_url } = await cloudinary.uploader.upload(image.path, {
            transformation: [
                {
                    effect: 'background_removal',
                    background_removal: 'remove_the_background'
                }
            ]
        })


        await sql`INSERT INTO creations (user_id,prompt,content,type)VALUES(${userId},'Remove-background from image',${secure_url},'image')`;

        res.json({ success: true, content: secure_url })
    } catch (error) {
        console.log(error.message)
        res.json({ success: false, message: error.message })
    }
}


export const removeImageObject = async (req, res) => {
    if (process.env.MOCK_AI === "true") {
        return res.json({
            success: true,
            content: "https://dummy.com/obj-removed"
        });
    }

    try {
        const { userId } = await req.auth();
        const { object } = req.body;
        const image = req.file;
        const plan = req.plan;

        //if (plan !== "premium") {
          //  return res.json({
            //    success: false,
              //  message: "This feature is only available for premium subscriptions."
            //});
        //}

        const { public_id } = await cloudinary.uploader.upload(image.path);

        const imageUrl = cloudinary.url(public_id, {
            transformation: [
                {
                    effect: `gen_remove:${object}`
                }
            ],
            resource_type: "image"
        });

        await sql`
            INSERT INTO creations (user_id, prompt, content, type)
            VALUES (
                ${userId},
                ${`Removed ${object} from image`},
                ${imageUrl},
                'image'
            )
        `;

        res.json({
            success: true,
            content: imageUrl
        });

    } catch (error) {
        console.log(error.message);
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};




export const resumeReview = async (req, res) => {
    if (process.env.MOCK_AI === "true") {
        return res.json({
            success: true,
            content: "Mock resume content",
        })
    }
    try {
        const { userId } = await req.auth();
        const resume = req.file;
        const plan = req.plan;

        //if (plan !== 'premium') {
          //  return res.json({ success: false, message: "This feature is only availabel for premium subscriptions." })
        //}

        if (resume.size > 5 * 1024 * 1024) {
            return res.json({ success: false, message: "'Resume file size exceeds allowed size (5MB).'" })

        }

        const dataBuffer = fs.readFileSync(resume.path)
        const pdfData = await pdf(dataBuffer)
        console.log("PDF TEXT");
        console.log(pdfData.text);
        console.log("LENGTH",pdfData.text.length);
        fs.unlinkSync(resume.path)
        const prompt = `Review the following resume and provide constructive feedback on its strengths,weaknesess,
        and areas for improvement.Resume Content:\n\n${pdfData.text}`

        const response = await AI.chat.completions.create({
            model: "gemini-2.5-flash",
            messages: [
                {
                    role: "user",
                    content: prompt,
                },
            ],
            temperature: 0.7,
            max_tokens: 1000,

        });

        const content = response.choices[0].message.content

        await sql`INSERT INTO creations (user_id,prompt,content,type)VALUES(${userId},${`Review the uploaded resume`},${content},'resume-review')`;

        res.json({ success: true, content })
    } catch (error) {
        console.log(error.message)
        return res.status(500).json({ success: false, message: error.message })
    }
}


