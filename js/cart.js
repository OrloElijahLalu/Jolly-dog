document.addEventListener("DOMContentLoaded", function () {
    let cart = JSON.parse(localStorage.getItem("cart")) || [];

    function saveCart() {
        localStorage.setItem("cart", JSON.stringify(cart));
    }

    function formatPrice(price) {
        return "₱" + Number(price).toFixed(2);
    }

    // MENU PAGE: cart is temporary browser data; confirmed orders go to MySQL.
    const cartItemsContainer = document.querySelector(".cart-items");

    if (cartItemsContainer) {
        const cartSummary = document.querySelector(".cart-summary");
        const clearCartBtn = document.querySelector(".cart-section button");
        const checkoutLink = document.querySelector(".cart-section a[href='checkout.html']");

        function updateTotals() {
            const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
            const spans = cartSummary.querySelectorAll("p span");
            if (spans[0]) spans[0].textContent = formatPrice(subtotal);
            if (spans[1]) spans[1].textContent = formatPrice(subtotal);
        }

        function renderCart() {
            cartItemsContainer.innerHTML = "";
            if (cart.length === 0) {
                cartItemsContainer.innerHTML = '<p class="empty-cart-msg">Your order is currently empty.</p>';
            } else {
                cart.forEach(function (item) {
                    const div = document.createElement("div");
                    div.classList.add("cart-item");
                    div.innerHTML = `
                        <div class="cart-item-info">
                            <h4></h4><p></p>
                        </div>
                        <div class="quantity-controls">
                            <button type="button" class="minus-btn">-</button>
                            <span>${item.quantity}</span>
                            <button type="button" class="plus-btn">+</button>
                        </div>
                        <p class="item-total">${formatPrice(item.price * item.quantity)}</p>`;
                    div.querySelector("h4").textContent = item.name;
                    div.querySelector(".cart-item-info p").textContent = formatPrice(item.price);
                    div.querySelector(".plus-btn").addEventListener("click", () => updateQuantity(item.name, 1));
                    div.querySelector(".minus-btn").addEventListener("click", () => updateQuantity(item.name, -1));
                    cartItemsContainer.appendChild(div);
                });
            }
            updateTotals();
            saveCart();
        }

        function updateQuantity(name, change) {
            const item = cart.find(item => item.name === name);
            if (!item) return;
            item.quantity += change;
            if (item.quantity <= 0) cart = cart.filter(item => item.name !== name);
            renderCart();
        }

        document.querySelectorAll(".food-card button").forEach(function (button) {
            button.addEventListener("click", function () {
                const card = button.closest(".food-card");
                const name = card.querySelector("h3").textContent.trim().replace(/:$/, "");
                const price = parseFloat(card.querySelector(".price").textContent.replace(/[₱,\\s]/g, ""));
                const existingItem = cart.find(item => item.name === name);
                if (existingItem) existingItem.quantity++;
                else cart.push({ name, price, quantity: 1 });
                renderCart();
            });
        });

        if (clearCartBtn) clearCartBtn.addEventListener("click", function () {
            cart = [];
            renderCart();
        });

        if (checkoutLink) checkoutLink.addEventListener("click", function (event) {
            if (cart.length === 0) {
                event.preventDefault();
                alert("Your cart is empty! Please add items first.");
            }
        });
        renderCart();
    }

    // CHECKOUT PAGE: send the order to PHP; PHP saves it in MySQL.
    const checkoutItems = document.getElementById("checkout-items");
    if (checkoutItems) {
        const checkoutTotalPrice = document.getElementById("checkout-total-price");
        const checkoutForm = document.getElementById("checkout-form");
        const confirmButton = checkoutForm.querySelector(".confirm-btn");

        function displayCheckoutCart() {
            checkoutItems.innerHTML = "";
            if (cart.length === 0) {
                checkoutItems.innerHTML = "<p>Your cart is empty.</p>";
                checkoutTotalPrice.textContent = formatPrice(0);
                confirmButton.disabled = true;
                return;
            }

            confirmButton.disabled = false;
            let total = 0;
            cart.forEach(function (item) {
                const itemTotal = item.price * item.quantity;
                total += itemTotal;
                const div = document.createElement("div");
                div.classList.add("summary-item");
                const nameSpan = document.createElement("span");
                const priceSpan = document.createElement("span");
                nameSpan.textContent = `${item.quantity}x ${item.name}`;
                priceSpan.textContent = formatPrice(itemTotal);
                div.append(nameSpan, priceSpan);
                checkoutItems.appendChild(div);
            });
            checkoutTotalPrice.textContent = formatPrice(total);
        }

        displayCheckoutCart();

        let lastCheckoutPayload = null;

        const verificationView   = document.getElementById("verification-view");
        const verificationForm   = document.getElementById("verification-form");
        const verificationInput  = document.getElementById("verification-code");
        const verifySubmitBtn    = document.getElementById("verify-submit-btn");
        const resendCodeBtn      = document.getElementById("resend-code-btn");
        const backToCheckoutBtn  = document.getElementById("back-to-checkout-btn");

        if (verificationInput) {
            verificationInput.addEventListener("input", function () {
                this.value = this.value.replace(/\D/g, "");
            });
        }

        async function requestVerificationCode(payload) {
            const response = await fetch("api/send_verification.php", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });
            const result = await response.json();
            if (!response.ok || !result.success) {
                throw new Error(result.message || "Unable to send verification code.");
            }
            return result;
        }

        checkoutForm.addEventListener("submit", async function (event) {
            event.preventDefault();
            if (cart.length === 0) {
                alert("Your cart is empty!");
                return;
            }

            lastCheckoutPayload = {
                customer_name: document.getElementById("customer-name").value.trim(),
                                      phone_number: document.getElementById("phone-number").value.trim(),
                                      customer_email: document.getElementById("customer-email").value.trim(),
                                      pickup_time: document.getElementById("pickup-time").value,
                                      items: cart.map(item => ({ name: item.name, quantity: item.quantity }))
            };

            confirmButton.disabled = true;
            confirmButton.textContent = "SENDING CODE...";

            try {
                await requestVerificationCode(lastCheckoutPayload);

                document.getElementById("verify-email-display").textContent = lastCheckoutPayload.customer_email;
                verificationInput.value = "";
                document.getElementById("checkout-view").hidden = true;
                verificationView.hidden = false;
                window.scrollTo(0, 0);
                verificationInput.focus();
            } catch (error) {
                alert(error.message);
                confirmButton.disabled = false;
            } finally {
                confirmButton.textContent = "CONFIRM ORDER";
            }
        });

        if (verificationForm) {
            verificationForm.addEventListener("submit", async function (event) {
                event.preventDefault();
                const code = verificationInput.value.trim();

                if (!/^\d{6}$/.test(code)) {
                    alert("Please enter the 6-digit numeric code sent to your email.");
                    return;
                }

                verifySubmitBtn.disabled = true;
                verifySubmitBtn.textContent = "VERIFYING...";

                try {
                    const response = await fetch("api/verify_order.php", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ code })
                    });
                    const result = await response.json();
                    if (!response.ok || !result.success) {
                        throw new Error(result.message || "Verification failed.");
                    }

                    document.getElementById("confirm-name").textContent = result.customer_name;
                    document.getElementById("confirm-time").textContent = result.pickup_time;
                    document.getElementById("confirm-total").textContent = formatPrice(result.total_amount);
                    document.getElementById("confirm-ref").textContent = result.reference_number;

                    cart = [];
                    localStorage.removeItem("cart");
                    verificationView.hidden = true;
                    document.getElementById("confirmation-view").hidden = false;
                    window.scrollTo(0, 0);
                } catch (error) {
                    alert(error.message);
                } finally {
                    verifySubmitBtn.disabled = false;
                    verifySubmitBtn.textContent = "VERIFY & PLACE ORDER";
                }
            });
        }

        if (resendCodeBtn) {
            resendCodeBtn.addEventListener("click", async function () {
                if (!lastCheckoutPayload) return;
                resendCodeBtn.disabled = true;
                resendCodeBtn.textContent = "SENDING...";
                try {
                    await requestVerificationCode(lastCheckoutPayload);
                    alert("A new 6-digit code has been sent to " + lastCheckoutPayload.customer_email);
                } catch (error) {
                    alert(error.message);
                } finally {
                    resendCodeBtn.disabled = false;
                    resendCodeBtn.textContent = "RESEND CODE";
                }
            });
        }

        if (backToCheckoutBtn) {
            backToCheckoutBtn.addEventListener("click", function () {
                verificationView.hidden = true;
                document.getElementById("checkout-view").hidden = false;
                confirmButton.disabled = false;
            });
        }

        function enforcePrepTimeWindow() {
            const pickupSelect = document.getElementById("pickup-time");
            const pickupNotice = document.getElementById("pickup-notice");
            if (!pickupSelect) return;

            const mainDishes = [
                "Special Fried Chicken",
                "Beef Salpicao",
                "Pangasius in Oyster",
                "Kaldereta",
                "Shrimp Bacon"
            ];
            const sideDishes = [
                "Mashed Potato",
                "Roasted Broccoli",
                "Salad",
                "Potato Marble",
                "Creamy Carbonara",
                "Creamy Carbonary"
            ];
            const desserts = [
                "Banana Split",
                "Leche Flan",
                "Halo-Halo",
                "Tiramisu",
                "Chocolate Sundae"
            ];

            let mainCount = 0;
            let sideCount = 0;
            let dessertCount = 0;

            cart.forEach(function (item) {
                if (mainDishes.includes(item.name)) {
                    mainCount += item.quantity;
                } else if (sideDishes.includes(item.name)) {
                    sideCount += item.quantity;
                } else if (desserts.includes(item.name)) {
                    dessertCount += item.quantity;
                }
            });

            const needsOneHour = mainCount >= 3 || sideCount >= 4 || dessertCount >= 5;
            const asapOption = pickupSelect.querySelector('option[value="ASAP"]');
            const oneHourOption = pickupSelect.querySelector('option[value="In 1 Hour"]'); if (oneHourOption) oneHourOption.disabled = needsOneHour;

            if (asapOption) asapOption.disabled = needsOneHour;

            if (needsOneHour) {
                if (pickupSelect.value === "ASAP") {
                    pickupSelect.value = "In 2 Hours";
                }
                if (pickupNotice) pickupNotice.hidden = false;
            } else {
                if (pickupNotice) pickupNotice.hidden = true;
            }
        }

        enforcePrepTimeWindow();

    }
});
