import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { ApiError, getErrorMessage } from '../api/client';
import { createOrder } from '../api/orders';
import { useCart } from '../context/CartContext';

interface FieldErrors {
  name?: string;
  email?: string;
}

// Same limits as the backend, checked here only to give instant feedback.
const MAX_NAME_LENGTH = 100;
const MAX_EMAIL_LENGTH = 254;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface CheckoutFormProps {
  /** True while totals are refreshing or the cart exceeds stock, so nobody orders against outdated data. */
  disabled: boolean;
  /** Called when the server says the cart no longer matches stock or the catalog. */
  onCartOutdated: () => void;
}

export function CheckoutForm({ disabled, onCartOutdated }: CheckoutFormProps) {
  const { items, clearCart } = useCart();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function placeOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const errors = validate(name, email);
    setFieldErrors(errors);
    if (errors.name || errors.email) return;

    setIsSubmitting(true);
    setSubmitError(null);
    try {
      // Only product ids and quantities are sent; the server decides every price.
      const order = await createOrder({ customerName: name.trim(), customerEmail: email.trim(), items });
      void navigate(`/orders/${order.id}`);
      clearCart();
    } catch (error) {
      if (isCartOutdatedError(error)) {
        // Someone else bought the stock first; reload the cart so the user sees what is still available.
        setSubmitError('Some items sold out while you were checking out. Your cart now shows the latest stock.');
        onCartOutdated();
      } else {
        setSubmitError(getErrorMessage(error));
      }
      setIsSubmitting(false);
    }
  }

  return (
    <form noValidate onSubmit={(event) => void placeOrder(event)} className="space-y-4">
      <h2 className="font-semibold">Checkout</h2>

      <Field
        id="customer-name"
        label="Full name"
        value={name}
        onChange={setName}
        error={fieldErrors.name}
        autoComplete="name"
      />
      <Field
        id="customer-email"
        label="Email"
        type="email"
        value={email}
        onChange={setEmail}
        error={fieldErrors.email}
        autoComplete="email"
      />

      {submitError && (
        <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-800">
          {submitError}
        </p>
      )}

      <button
        type="submit"
        disabled={disabled || isSubmitting}
        className="w-full rounded-md bg-indigo-600 px-4 py-2 font-medium text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"
      >
        {isSubmitting ? 'Placing order…' : 'Place order'}
      </button>
    </form>
  );
}

interface FieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  type?: 'text' | 'email';
  autoComplete: string;
}

function Field({ id, label, value, onChange, error, type = 'text', autoComplete }: FieldProps) {
  const errorId = `${id}-error`;
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
      </label>
      <input
        id={id}
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        autoComplete={autoComplete}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm aria-invalid:border-red-500"
      />
      {error && (
        <p id={errorId} className="text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

function isCartOutdatedError(error: unknown): boolean {
  return error instanceof ApiError && (error.code === 'INSUFFICIENT_STOCK' || error.code === 'PRODUCT_NOT_FOUND');
}

function validate(name: string, email: string): FieldErrors {
  const errors: FieldErrors = {};
  const trimmedName = name.trim();
  const trimmedEmail = email.trim();

  if (!trimmedName) errors.name = 'Please enter your name.';
  else if (trimmedName.length > MAX_NAME_LENGTH) errors.name = `Name must be at most ${MAX_NAME_LENGTH} characters.`;

  if (!trimmedEmail) errors.email = 'Please enter your email.';
  else if (trimmedEmail.length > MAX_EMAIL_LENGTH || !EMAIL_PATTERN.test(trimmedEmail)) {
    errors.email = 'Please enter a valid email address.';
  }

  return errors;
}
