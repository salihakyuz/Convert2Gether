<?xml version="1.0" encoding="UTF-8"?>
<!-- Örnek şablon. Resmî GİB şablonu değildir. -->
<xsl:stylesheet version="2.0"
	xmlns:xsl="http://www.w3.org/1999/XSL/Transform"
	xmlns:inv="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"
	xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"
	xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2"
	exclude-result-prefixes="inv cac cbc">
	<xsl:output method="html" encoding="UTF-8"/>
	<xsl:decimal-format name="tr" decimal-separator="," grouping-separator="."/>

	<xsl:template match="/inv:Invoice">
		<html>
			<head>
				<title>Fatura <xsl:value-of select="cbc:ID"/></title>
				<style>
					body { font: 14px Arial, sans-serif; margin: 32px; color: #222; }
					table { width: 100%; border-collapse: collapse; margin: 24px 0; }
					th, td { padding: 7px; border-bottom: 1px solid #ccc; text-align: left; }
					.sayi { text-align: right; }
				</style>
			</head>
			<body>
				<h1>ÖRNEK FATURA</h1>
				<p>No: <xsl:value-of select="cbc:ID"/> · Tarih: <xsl:value-of select="format-date(cbc:IssueDate, '[D01].[M01].[Y0001]')"/></p>
				<p>Satıcı: <xsl:value-of select="cac:AccountingSupplierParty/cac:Party/cac:PartyName/cbc:Name"/></p>
				<p>Alıcı: <xsl:value-of select="cac:AccountingCustomerParty/cac:Party/cac:PartyName/cbc:Name"/></p>
				<table>
					<tr><th>Ürün</th><th class="sayi">Miktar</th><th class="sayi">Tutar</th></tr>
					<xsl:apply-templates select="cac:InvoiceLine"/>
				</table>
				<p class="sayi"><b>Ödenecek: <xsl:value-of select="format-number(cac:LegalMonetaryTotal/cbc:PayableAmount, '#.##0,00', 'tr')"/> TL</b></p>
			</body>
		</html>
	</xsl:template>

	<xsl:template match="cac:InvoiceLine">
		<tr>
			<td><xsl:value-of select="cac:Item/cbc:Name"/></td>
			<td class="sayi"><xsl:value-of select="cbc:InvoicedQuantity"/></td>
			<td class="sayi"><xsl:value-of select="format-number(cbc:LineExtensionAmount, '#.##0,00', 'tr')"/></td>
		</tr>
	</xsl:template>
</xsl:stylesheet>
