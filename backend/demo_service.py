from sqlalchemy.orm import Session
from sqlalchemy import text
import auth, models, secrets, random, datetime

DEMO_EMAIL = "demo@finora.ai"

def ensure_demo_user_and_seed(db: Session) -> models.User:
    user = db.query(models.User).filter(models.User.email == DEMO_EMAIL).first()
    if not user:
        user = models.User(
            name="Demo Reviewer",
            email=DEMO_EMAIL,
            password_hash=auth.get_password_hash(secrets.token_urlsafe(32)),
            location="Dhaka",
            currency="BDT",
            is_active=True,
        )
        db.add(user)
        db.commit()
        db.refresh(user)

        db.add(models.ProfileSettings(user_id=user.id, phone_number="+8801700000000", base_currency="BDT"))
        db.add(models.TaxProfile(user_id=user.id, tax_year=2026, estimated_annual_gross=720000.00, total_tax_withheld=36000.00))

        accounts = [
            models.Account(user_id=user.id, institution="EBL Skybanking", account_type="SAVINGS", balance=145000.00),
            models.Account(user_id=user.id, institution="BRAC Bank", account_type="FDR", balance=200000.00, interest_rate=7.50, maturity_date=datetime.datetime(2027, 5, 1)),
            models.Account(user_id=user.id, institution="City Bank Amex", account_type="CREDIT", balance=28500.00, credit_limit=150000.00),
        ]
        db.add_all(accounts)

        db.add(models.Loan(
            user_id=user.id,
            loan_type="AUTO",
            name="TVS Apache RTR 160 4V Loan",
            principal=220000.00,
            remaining_balance=135000.00,
            apr=8.50,
            term_months=36,
            monthly_emi=6945.00,
        ))

        sample_docs = [
            models.DocumentChunk(
                user_id=user.id,
                source_filename="StarTech_Monitor_Invoice_2026.pdf",
                doc_category="WARRANTY",
                chunk_text="Star Tech & Engineering Ltd Invoice #ST-88412: ASUS TUF Gaming VG249QM5F 23.8-inch 260Hz Monitor purchased for BDT 34,500. Warranty: 3 years official brand replacement warranty covering panel dead pixels (more than 3) and power board failure. Physical or liquid damage excluded. 7-day unopened return window.",
            ),
            models.DocumentChunk(
                user_id=user.id,
                source_filename="CityBank_Amex_Cardholder_Terms_2026.pdf",
                doc_category="POLICY",
                chunk_text="City Bank American Express Gold Credit Card Policy: Statement generated on the 15th of each month; payment due within 20 days. Minimum payment due is 5% of statement balance or BDT 500. Late payment fee BDT 1,000. International e-commerce transactions incur a 2.5% cross-border markup.",
            ),
            models.DocumentChunk(
                user_id=user.id,
                source_filename="BRAC_Bank_FDR_Certificate_2026.pdf",
                doc_category="STATEMENT",
                chunk_text="BRAC Bank Fixed Deposit Receipt #FDR-90214: Principal BDT 200,000 locked for 12 months at 7.50% annual interest rate maturing May 1, 2027. Early encashment before 90 days forfeits accrued interest; encashment after 90 days pays savings rate minus 1% penalty.",
            ),
        ]
        db.add_all(sample_docs)
        db.commit()

    tx_count = db.query(models.Transaction).filter(models.Transaction.user_id == user.id).count()
    if tx_count < 12:
        insert_sql = text(
            "INSERT INTO transactions (user_id, amount, title, category, type, date) "
            "VALUES (:u, :a, :t, :c, CAST(:tp AS transactiontype), :d)"
        )
        for month in range(1, 13):
            gross_pay = 60000.00
            tax_withholding = round(gross_pay * 0.05, 2)

            db.execute(insert_sql, {"u": user.id, "a": gross_pay, "t": "Tech Support Salary", "c": "Salary", "tp": "INCOME", "d": f"2026-{month:02d}-01 10:00:00"})
            db.execute(insert_sql, {"u": user.id, "a": tax_withholding, "t": "Automated Income Tax", "c": "Tax", "tp": "EXPENSE", "d": f"2026-{month:02d}-01 10:05:00"})
            db.execute(insert_sql, {"u": user.id, "a": 6945.00, "t": "TVS Loan EMI", "c": "Debt", "tp": "EXPENSE", "d": f"2026-{month:02d}-05 09:00:00"})
            db.execute(insert_sql, {"u": user.id, "a": 15000.00, "t": "Apartment Rent", "c": "Housing", "tp": "EXPENSE", "d": f"2026-{month:02d}-02 10:00:00"})
            db.execute(insert_sql, {"u": user.id, "a": 1200.00, "t": "Spotify & Netflix", "c": "Subscriptions", "tp": "EXPENSE", "d": f"2026-{month:02d}-10 14:00:00"})

            cats = ["Food", "Transport", "General"]
            for _ in range(6):
                c = random.choice(cats)
                a = round(random.uniform(500.0, 3500.0), 2)
                db.execute(insert_sql, {"u": user.id, "a": a, "t": f"Misc {c}", "c": c, "tp": "EXPENSE", "d": f"2026-{month:02d}-{random.randint(11, 28):02d} 14:00:00"})
        db.commit()

    return user
