# AI cục bộ, 0 đồng phí inference

## Cách hoạt động

Hỏi AI mở drawer riêng. Chỉ khi người dùng bấm **Tải AI miễn phí** mới khởi động worker/runtime và tải mô hình. `@mlc-ai/web-llm` 0.2.89, Qwen2.5-Coder-1.5B-Instruct 4-bit, context 4.096 tokens, tối đa 640 output tokens. GPU có shader-f16 dùng q4f16; nếu không dùng q4f32. Cả hai biến thể có weights khoảng 868.547.584 byte (~869 MB), thêm tokenizer/WASM. WebLLM công bố mức bộ nhớ GPU khoảng 1,6–1,9 GB cho model này; nên có khoảng 2 GB khả dụng trở lên. Không bảo đảm mọi driver, trình duyệt hoặc máy RAM thấp đều chạy.

Nguồn model và WASM công khai, revision SHA ghim trong `src/ai/model.ts`. Không tải weights vào repository hoặc artifact Pages. Model được tải trực tiếp từ Hugging Face và binary library từ GitHub MLC; chúng có thể thay đổi chính sách/rate limit hoặc tạm gián đoạn. Không chuyển sang dịch vụ trả phí khi gặp lỗi. Không đăng ký dịch vụ hay cung cấp thẻ.

Mọi câu hỏi và code được chuyển từ UI sang Dedicated Worker bằng postMessage và token hóa/suy luận bằng GPU tại máy người dùng. Worker chỉ cho phép fetch GET/HEAD tới đường dẫn model/library đã chọn; không có endpoint inference, POST prompt, telemetry hay API key. Redirect CDN trong quá trình tải tệp có thể đi qua hạ tầng Hugging Face/Xet. Nhà cung cấp tệp có thể thấy request tải, IP và metadata mạng thông thường, **không nhận câu hỏi hoặc source code từ ứng dụng**.

## Ngữ cảnh

Checkbox cho phép tắt đính kèm code. Khi bật, gửi vào mô hình cục bộ: code rút gọn tối đa 3.200 ký tự quanh dòng đang xem nếu dài, stdin ngắn, biến/scope/output và lỗi của snapshot hiện tại. Lịch sử tối đa 4 messages gần nhất, mỗi message tối đa 1.000 ký tự. Câu hỏi tối đa 1.500 ký tự. Đếm bằng tokenizer thật và loại bớt lịch sử để dành chỗ cho câu trả lời; nếu vẫn quá dài, báo lỗi và đề nghị rút ngắn. Không giả vờ đã đọc toàn bộ tệp dài.

AI không thay thế lexer/parser/interpreter hay giải thích AST đã có. Các lỗi runtime, việc chạy chương trình và trace là kết quả của engine, không do AI đoán. Model có thể hiểu C++ ngoài tập con MVP, nhưng nút Chạy vẫn chỉ hỗ trợ tập con đã công khai. Nội dung model là gợi ý, không bảo đảm đúng và không tự áp dụng vào editor.

## Tài nguyên và riêng tư

Cache model dùng browser Cache API. Đóng drawer hoặc Giải phóng GPU terminate worker, giữ cache để nạp lại. Xóa mô hình dùng API xóa cache model, không xóa code/snippet/localStorage. Hội thoại chỉ trong bộ nhớ tab. Stop ngắt generation. Watchdog chờ phản hồi, cho phép tải tối đa 15 phút, không có token trong 90 giây thì dừng; GPU/driver vẫn có thể gây chậm hoặc lỗi nên người dùng luôn có thể đóng drawer.

App shell giữ offline cache nhỏ; không precache AI worker ~6 MB khi chưa chọn tải AI. Khi đã truy cập, file worker có thể được cache như asset cùng origin; weights do WebLLM cache riêng. Cache có thể bị trình duyệt dọn. Việc inference đã nạp có thể tiếp tục khi ngắt mạng, không cần máy chủ. Không cần máy cá nhân làm server 24/7.

## Phí và giấy phép, kiểm tra 2026-12-28

0 đồng phí API/inference/server cho cách triển khai này; dùng tài nguyên GPU/RAM, điện và đường truyền của người dùng. Hosting vẫn là GitHub Pages/Actions public free trong hạn mức. Không hứa miễn phí vô thời hạn nếu nhà cung cấp thay đổi chính sách. Không có dịch vụ AI cloud được bật để tự động phát sinh phí.

- WebLLM, Apache-2.0: https://github.com/mlc-ai/web-llm
- Tài liệu WebGPU/browser execution: https://webllm.mlc.ai/docs/
- Qwen model, Apache-2.0: https://huggingface.co/Qwen/Qwen2.5-Coder-1.5B-Instruct
- MLC weights: https://huggingface.co/mlc-ai/Qwen2.5-Coder-1.5B-Instruct-q4f16_1-MLC
- Binary libraries, Apache-2.0: https://github.com/mlc-ai/binary-mlc-llm-libs

## Kiểm thử

Unit/integration kiểm tra dựng ngữ cảnh, giới hạn lịch sử, revision, quy tắc network. E2E thông thường kiểm tra UI và nhánh thiếu WebGPU mà không tải weights. Kiểm thử GPU thật được thực hiện riêng trên Chromium đầy đủ và GPU NVIDIA; xem TEST_REPORT.md. Không đánh dấu test UI/mock thành bằng chứng model đã suy luận thật.

Để lặp lại kiểm thử GPU thật khi phát triển: chạy production preview ở cổng 4173 rồi `npm run test:ai`; hoặc đặt `AI_BASE_URL` trỏ tới website công khai. Lệnh dùng Chromium đầy đủ (không phải headless shell), cache trong `.tools/ai-browser-profile`, có thể tải gần 0,9 GB và cần GPU. Test hỏi kết quả 8, sau đó sửa code thành biến birds = 37 và hỏi khi ngắt mạng. Artifact tại `test-results/ai-real-result.json`. Lệnh này không được tự chạy trên CI runner không có GPU.
